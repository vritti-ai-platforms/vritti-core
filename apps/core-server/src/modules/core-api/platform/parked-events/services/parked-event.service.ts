import { Inject, Injectable, Logger } from '@nestjs/common';
import { type FilterCondition, isFilterCurrencyValue, type SortCondition } from '@vritti/api-sdk/conditions';
import type { TablePageRequest } from '@vritti/api-sdk/data-table';
import { BadRequestException, NotFoundException, ServiceUnavailableException } from '@vritti/api-sdk/exceptions';
import {
  JETSTREAM_CONNECTION,
  type JetStreamConnection,
  SUBJECT_PREFIX,
  TERMINATED_STREAM,
} from '@vritti/api-sdk/jetstream';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { ParkedEventDto, type ParkedEventRecord } from '../dto/entity/parked-event.dto';
import { ParkedEventDetailDto } from '../dto/entity/parked-event-detail.dto';
import type { ParkedEventsCountResponseDto } from '../dto/response/parked-events-count-response.dto';
import type { ParkedEventsPageResponseDto } from '../dto/response/parked-events-page-response.dto';

interface StoredRecord {
  seq: number;
  time: Date;
  string(): string;
}

const FILTER_FIELDS = ['consumer', 'consumerService', 'eventService', 'orgId'] as const;
const SEARCH_FIELDS = ['consumer', 'subject', 'reason'] as const;
const SORT_FIELDS = ['parkedAt', 'consumer'] as const;
const READ_BATCH = 256;
const READ_WAIT_MS = 2_000;
const NO_MESSAGE_FOUND = 10037;

type FilterField = (typeof FILTER_FIELDS)[number];
type SearchField = (typeof SEARCH_FIELDS)[number];
type SortField = (typeof SORT_FIELDS)[number];
type FieldSort = SortCondition & { field: SortField };

const DEFAULT_SORT: FieldSort[] = [{ field: 'parkedAt', direction: 'desc' }];

@Injectable()
export class ParkedEventService {
  private readonly logger = new Logger(ParkedEventService.name);

  constructor(@Inject(JETSTREAM_CONNECTION) private readonly connection: JetStreamConnection | null) {}

  // Republishes a parked event to its original subject, then removes the parked record; a failed publish keeps it parked
  async replay(seq: number): Promise<SuccessResponseDto> {
    const connection = this.requireConnection();
    const record = await this.requireRecord(connection, seq);
    if (!record.subject.startsWith(`${SUBJECT_PREFIX}.`) || record.body === '') {
      throw new BadRequestException({
        label: 'Cannot Replay Event',
        detail: 'The parked record does not hold an event the stream can take again. Dismiss it instead.',
      });
    }

    this.logger.log(`Replaying parked event ${seq} — consumer: ${record.durable}, subject: ${record.subject}`);
    try {
      // The message id makes a repeated replay inside the stream's duplicate window a no-op
      await connection.js.publish(record.subject, record.body, { msgID: `replay-${seq}` });
    } catch (error: unknown) {
      this.logger.error(`Replay of parked event ${seq} was not published — ${this.messageOf(error)}`);
      throw new ServiceUnavailableException({
        label: 'Replay Failed',
        detail: 'The event stream did not accept the event, so it stays parked. Try again shortly.',
      });
    }

    try {
      await connection.jsm.streams.deleteMessage(TERMINATED_STREAM, seq);
    } catch (error: unknown) {
      // Another replay or dismiss removed the record first, which leaves the same outcome
      if (this.isMessageGone(error)) return { success: true, message: 'Event replayed.' };
      this.logger.error(`Parked event ${seq} was replayed but its record was not removed — ${this.messageOf(error)}`);
      throw new ServiceUnavailableException({
        label: 'Parked Record Kept',
        detail: 'The event was replayed, but it is still listed here. Dismiss it rather than replaying it again.',
      });
    }
    return { success: true, message: 'Event replayed.' };
  }

  // Finds one parked event with its original body
  async findById(seq: number): Promise<ParkedEventDetailDto> {
    const record = await this.requireRecord(this.requireConnection(), seq);
    return ParkedEventDetailDto.from(record);
  }

  // Reads every parked event, then filters, searches, sorts and pages them in memory
  async findForTable(page: TablePageRequest): Promise<ParkedEventsPageResponseDto> {
    const events = await this.readAll(this.requireConnection());
    const conditions = [...(page.filters.panel ?? []), ...(page.filters.context ?? [])];
    const search = page.search?.value.trim().toLowerCase() ?? '';
    const searchFields = this.searchFieldsOf(page.search?.columnId);
    const matching = events.filter(
      (event) =>
        conditions.every((condition) => this.matches(event, condition)) &&
        (search === '' ||
          searchFields.length === 0 ||
          searchFields.some((field) => event[field].toLowerCase().includes(search))),
    );
    const sort = page.sort.filter((condition): condition is FieldSort => this.isSortField(condition.field));
    matching.sort((a, b) => this.compare(a, b, sort.length > 0 ? sort : DEFAULT_SORT));

    const { offset, limit } = page.pagination;
    return { result: matching.slice(offset, offset + limit), count: matching.length };
  }

  // Counts the parked events the deployment holds
  async findCount(): Promise<ParkedEventsCountResponseDto> {
    const info = await this.requireConnection().jsm.streams.info(TERMINATED_STREAM);
    return { count: info.state.messages };
  }

  // Dismisses a parked event without replaying it
  async delete(seq: number): Promise<SuccessResponseDto> {
    const connection = this.requireConnection();
    const record = await this.requireRecord(connection, seq);
    this.logger.log(`Dismissing parked event ${seq} — consumer: ${record.durable}, subject: ${record.subject}`);
    await connection.jsm.streams.deleteMessage(TERMINATED_STREAM, seq).catch((error: unknown) => {
      // Another replay or dismiss removed the record first, which leaves the same outcome
      if (!this.isMessageGone(error)) throw error;
    });
    return { success: true, message: 'Event dismissed.' };
  }

  // Narrows the JetStream connection, which is null only when JetStream is turned off for the process
  private requireConnection(): JetStreamConnection {
    if (!this.connection) {
      throw new ServiceUnavailableException({
        label: 'Event Stream Off',
        detail: 'JetStream is turned off on this deployment, so its parked events cannot be read.',
      });
    }
    return this.connection;
  }

  // Loads one parked record by its stream sequence, or throws when the stream no longer holds it
  private async requireRecord(connection: JetStreamConnection, seq: number): Promise<ParkedEventRecord> {
    const stored = seq >= 1 ? await connection.jsm.streams.getMessage(TERMINATED_STREAM, { seq }) : null;
    if (!stored) throw new NotFoundException('Parked event not found.');
    return this.toRecord(stored);
  }

  // Reads the whole parked stream through an ephemeral ordered consumer, which leaves no durable behind; each record's
  // body is dropped as it is read, so a large stream never sits in memory whole
  private async readAll(connection: JetStreamConnection): Promise<ParkedEventDto[]> {
    const info = await connection.jsm.streams.info(TERMINATED_STREAM);
    if (info.state.messages === 0) return [];

    const consumer = await connection.js.consumers.get(TERMINATED_STREAM);
    const records: ParkedEventDto[] = [];
    try {
      let done = false;
      while (!done) {
        const batch = await consumer.fetch({ max_messages: READ_BATCH, expires: READ_WAIT_MS });
        let received = 0;
        for await (const message of batch) {
          received += 1;
          records.push(ParkedEventDto.from(this.toRecord(message)));
          // Nothing left after this message, so the read has caught up with the stream
          if (message.info.pending === 0) {
            done = true;
            break;
          }
        }
        // An empty batch means the stream emptied while it was being read
        if (received === 0) done = true;
      }
    } finally {
      await consumer.delete().catch((error: unknown) => {
        this.logger.warn(`Could not remove the ordered consumer reading parked events — ${this.messageOf(error)}`);
      });
    }
    return records;
  }

  // Reads a stored record into its fields, falling back to the stored message for anything the record lacks
  private toRecord(stored: StoredRecord): ParkedEventRecord {
    const fields = this.parseRecord(stored.string());
    return {
      seq: stored.seq,
      durable: typeof fields.durable === 'string' ? fields.durable : '',
      subject: typeof fields.subject === 'string' ? fields.subject : '',
      reason: typeof fields.reason === 'string' ? fields.reason : '',
      deliveries: typeof fields.deliveries === 'number' ? fields.deliveries : 0,
      terminatedAt: typeof fields.terminatedAt === 'string' ? fields.terminatedAt : stored.time.toISOString(),
      body: typeof fields.body === 'string' ? fields.body : '',
    };
  }

  // Parses a parked record's JSON, answering an empty object for anything that is not a JSON object
  private parseRecord(raw: string): Record<string, unknown> {
    try {
      const parsed: unknown = JSON.parse(raw);
      return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : {};
    } catch {
      return {};
    }
  }

  // Applies a filter as the SQL tables do: unknown fields and operators are skipped, a null matches nothing
  private matches(event: ParkedEventDto, condition: FilterCondition): boolean {
    if (!this.isFilterField(condition.field) || isFilterCurrencyValue(condition.value)) return true;
    const actual = event[condition.field];
    if (actual === null) return false;

    const values = (Array.isArray(condition.value) ? condition.value : [condition.value]).map(String);
    const contains = (): boolean => values.some((value) => actual.toLowerCase().includes(value.toLowerCase()));
    switch (condition.operator) {
      case 'equals':
      case 'isAnyOf':
        return values.includes(actual);
      case 'notEquals':
      case 'isNotAnyOf':
        return !values.includes(actual);
      case 'contains':
        return contains();
      case 'notContains':
        return !contains();
      default:
        return true;
    }
  }

  // Orders two events by the sort conditions in turn, newest record first when they tie
  private compare(a: ParkedEventDto, b: ParkedEventDto, sort: FieldSort[]): number {
    for (const { field, direction } of sort) {
      if (a[field] !== b[field]) return (a[field] < b[field] ? -1 : 1) * (direction === 'asc' ? 1 : -1);
    }
    return b.seq - a.seq;
  }

  // Lists the fields a search reads: all three for the table-wide search, else the one it names (none if unknown)
  private searchFieldsOf(columnId: string | undefined): readonly SearchField[] {
    if (!columnId || columnId === 'all') return SEARCH_FIELDS;
    return SEARCH_FIELDS.filter((field) => field === columnId);
  }

  // Tells whether a filter names one of the fields the table filters on
  private isFilterField(field: string): field is FilterField {
    return (FILTER_FIELDS as readonly string[]).includes(field);
  }

  // Tells whether a sort names one of the fields the table sorts by
  private isSortField(field: string): field is SortField {
    return (SORT_FIELDS as readonly string[]).includes(field);
  }

  // Tells whether NATS refused a delete because the stream no longer holds the message (its NoMessageFound code)
  private isMessageGone(error: unknown): boolean {
    return typeof error === 'object' && error !== null && 'code' in error && error.code === NO_MESSAGE_FOUND;
  }

  // Reads an error's message without assuming its type
  private messageOf(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
  }
}
