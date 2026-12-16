import { Injectable, Logger } from '@nestjs/common';
import type { Address } from '@vritti/api-sdk/address';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import type { TableState } from '@vritti/api-sdk/data-table';
import { and, desc, eq, type SQL } from '@vritti/api-sdk/drizzle-orm';
import { NotFoundException } from '@vritti/api-sdk/exceptions';
import {
  type NewStockTransferIssue,
  type NewStockTransferIssueLine,
  type StockTransferDocumentType,
  StockTransferDocumentTypeValues,
  type StockTransferIssue,
  type StockTransferIssueLine,
  stockTransferIssues,
} from '@/db/schema';
import { StockTransferIssueDto } from '../dto/entity/stock-transfer-issue.dto';
import { StockTransferIssueRowDto } from '../dto/entity/stock-transfer-issue-row.dto';
import {
  type StockTransferIssueLineRow,
  StockTransferIssueLinesDomainRepository,
} from '../repositories/stock-transfer-issue-lines.repository';
import {
  type StockTransferIssueRow,
  StockTransferIssuesDomainRepository,
} from '../repositories/stock-transfer-issues.repository';

@Injectable()
export class StockTransferIssuesDomainService {
  private readonly logger = new Logger(StockTransferIssuesDomainService.name);

  private static readonly SORT_FIELD_MAP: FieldMap = {
    issueNumber: { column: stockTransferIssues.issueNumber, type: 'string' },
    issueDate: { column: stockTransferIssues.issueDate, type: 'string' },
    createdAt: { column: stockTransferIssues.createdAt, type: 'string' },
  };

  constructor(
    private readonly repository: StockTransferIssuesDomainRepository,
    private readonly linesRepository: StockTransferIssueLinesDomainRepository,
  ) {}

  // Writes an issue's header under the next issue number, in the caller's transaction
  async create(input: Omit<NewStockTransferIssue, 'issueNumber'>): Promise<StockTransferIssue> {
    const issueNumber = await this.repository.generateIssueNumber();
    const issue = await this.repository.create({ ...input, issueNumber });
    this.logger.log(`Created stock transfer issue ${issue.issueNumber}`);
    return issue;
  }

  // Writes an issue's lines, in the caller's transaction
  addLines(lines: NewStockTransferIssueLine[]): Promise<StockTransferIssueLine[]> {
    return this.linesRepository.createMany(lines);
  }

  // Links the tax invoice raised for an issue
  async setSalesInvoice(issueId: string, salesInvoiceId: string): Promise<void> {
    await this.repository.update(issueId, { salesInvoiceId });
  }

  // Marks an issue taken back by the given user with a reason, in the caller's transaction
  async reverse(issueId: string, reversedBy: string, reason: string): Promise<void> {
    await this.repository.update(issueId, { reversedBy, reversedAt: new Date(), reversalReason: reason });
    this.logger.log(`Reversed stock transfer issue ${issueId}`);
  }

  // Returns one issue with its lines, which either site reads
  async findById(issueId: string): Promise<StockTransferIssueDto> {
    const issue = await this.findDetailOrThrow(issueId);
    return StockTransferIssueDto.from(issue, await this.linesRepository.findOfIssue(issueId));
  }

  // Loads an issue, or refuses an unknown one
  async findDetailOrThrow(issueId: string): Promise<StockTransferIssueRow> {
    const issue = await this.repository.findDetail(issueId);
    if (!issue) throw new NotFoundException('Stock transfer issue not found.');
    return issue;
  }

  // Returns one page of a transfer's issues, newest first
  async findForTable(
    transferId: string,
    state: TableState,
  ): Promise<{ result: StockTransferIssueRowDto[]; count: number }> {
    const orderBy = FilterProcessor.buildOrderBy(state.sort, StockTransferIssuesDomainService.SORT_FIELD_MAP);
    const { limit = 20, offset = 0 } = state.pagination;
    const { result, count } = await this.repository.findForTable({
      where: and(eq(stockTransferIssues.stockTransferId, transferId)) as SQL,
      orderBy: orderBy.length > 0 ? orderBy : [desc(stockTransferIssues.createdAt)],
      limit,
      offset,
    });
    return { result: result.map(StockTransferIssueRowDto.from), count };
  }

  // Loads an issue's lines with how much of each is received or written off
  findLinesOfIssue(issueId: string): Promise<StockTransferIssueLineRow[]> {
    return this.linesRepository.findOfIssue(issueId);
  }

  // Loads the transfer's issue lines that still have stock on its way
  findInTransitLines(transferId: string): Promise<StockTransferIssueLineRow[]> {
    return this.linesRepository.findInTransit(transferId);
  }

  // Counts a transfer's issues
  countOfTransfer(transferId: string): Promise<number> {
    return this.repository.count(eq(stockTransferIssues.stockTransferId, transferId));
  }

  // The document an issue travels on: a delivery note between sites under one registration, or both under none; a
  // tax invoice between two registrations, or one and none
  documentTypeOf(
    supplyingRegistrationId: string | null,
    receivingRegistrationId: string | null,
  ): StockTransferDocumentType {
    return supplyingRegistrationId === receivingRegistrationId
      ? StockTransferDocumentTypeValues.DELIVERY_NOTE
      : StockTransferDocumentTypeValues.TAX_INVOICE;
  }

  // The region whose transport document rule applies to what a site sends: its registration's jurisdiction, else the
  // jurisdiction named as its address's region, else none
  async sendingJurisdictionOf(registrationId: string | null, address: Address): Promise<string | null> {
    const registered = registrationId ? await this.repository.findRegistrationJurisdictionId(registrationId) : null;
    if (registered) return registered;
    if (!address.region) return null;
    return this.repository.findRegionJurisdictionId(address.countryCode, address.region);
  }

  // Holds the transfer for the rest of the transaction, so two issues or receipts of it run one after the other
  lockTransfer(transferId: string): Promise<void> {
    return this.repository.lockTransfer(transferId);
  }

  // Moves the rest of the transaction to another site and its legal entity
  enterSite(siteId: string, legalEntityId: string): Promise<void> {
    return this.repository.enterSite(siteId, legalEntityId);
  }
}
