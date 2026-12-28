import {
  type DueWork,
  PaymentIntentsDomainRepository,
} from '@domain/payment-intents/repositories/payment-intents.repository';
import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { PaymentIntentsEventsService } from '@/modules/organization/payment-intents/events/services/payment-intents-events.service';
import { PaymentIntentsPartRefundsService } from '@/modules/organization/payment-intents/refunds/services/payment-intents-part-refunds.service';
import { PaymentIntentsRefundsService } from '@/modules/organization/payment-intents/refunds/services/payment-intents-refunds.service';
import { PaymentIntentsRootService } from '@/modules/organization/payment-intents/root/services/payment-intents-root.service';

const EVENT_RELAY_MS = 30_000;
const INTENT_EXPIRY_MS = 5 * 60_000;
const REFUND_SYNC_MS = 10 * 60_000;
const BATCH_SIZE = 100;

type JobName = 'event-relay' | 'intent-expiry' | 'refund-sync';

@Injectable()
export class PaymentJobsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PaymentJobsService.name);
  private readonly timers: NodeJS.Timeout[] = [];
  private readonly running = new Set<JobName>();

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly intents: PaymentIntentsDomainRepository,
    private readonly eventsService: PaymentIntentsEventsService,
    private readonly rootService: PaymentIntentsRootService,
    private readonly refundsService: PaymentIntentsRefundsService,
    private readonly partRefundsService: PaymentIntentsPartRefundsService,
  ) {}

  // Starts the sweeps on their timers; a test process boots none
  onModuleInit(): void {
    if (process.env.NODE_ENV === 'test') return;
    this.schedule('event-relay', EVENT_RELAY_MS, () => this.relayEvents());
    this.schedule('intent-expiry', INTENT_EXPIRY_MS, () => this.expireStaleIntents());
    this.schedule('refund-sync', REFUND_SYNC_MS, () => this.syncPendingRefunds());
    this.logger.log('Payment background jobs started');
  }

  // Stops the timers on shutdown
  onModuleDestroy(): void {
    for (const timer of this.timers) clearInterval(timer);
    this.timers.length = 0;
  }

  // Publishes every outbox event still waiting, oldest first within each organization
  relayEvents(): Promise<void> {
    return this.runExclusive('event-relay', () =>
      this.forEachOrganization('event-relay', 'events', async () => {
        await this.eventsService.publishPending(BATCH_SIZE);
      }),
    );
  }

  // Expires the intents nobody paid within their window
  expireStaleIntents(): Promise<void> {
    return this.runExclusive('intent-expiry', () =>
      this.forEachOrganization('intent-expiry', 'expiry', async () => {
        await this.rootService.expireStale(BATCH_SIZE);
      }),
    );
  }

  // Asks the gateway after each refund, of a whole payment or a part, it has not confirmed
  syncPendingRefunds(): Promise<void> {
    return this.runExclusive('refund-sync', () =>
      this.forEachOrganization('refund-sync', 'refunds', async () => {
        const pending = await this.refundsService.listRefundPending(BATCH_SIZE);
        for (const intent of pending) {
          try {
            await this.refundsService.syncRefund({ paymentIntentId: intent.id });
          } catch (error: unknown) {
            this.logger.warn(`Refund sync of intent ${intent.id} failed: ${describe(error)}`);
          }
        }
        await this.partRefundsService.syncPending(BATCH_SIZE);
      }),
    );
  }

  // Runs a job on an interval that never keeps the process alive through shutdown
  private schedule(name: JobName, intervalMs: number, job: () => Promise<void>): void {
    const timer = setInterval(() => {
      job().catch((error: unknown) => this.logger.error(`Payment job ${name} crashed: ${describe(error)}`));
    }, intervalMs);
    timer.unref();
    this.timers.push(timer);
  }

  // Runs a job unless the previous run of the same job has not finished
  private async runExclusive(name: JobName, job: () => Promise<void>): Promise<void> {
    if (this.running.has(name)) {
      this.logger.debug(`Payment job ${name} still running — skipping this tick`);
      return;
    }
    this.running.add(name);
    try {
      await job();
    } finally {
      this.running.delete(name);
    }
  }

  // Runs the work once per organization with due work, under its RLS context; one failing never stops the rest
  private async forEachOrganization(name: JobName, work: DueWork, run: () => Promise<void>): Promise<void> {
    const organizationIds = await this.intents.findOrganizationsWithDueWork(work);
    for (const orgId of organizationIds) {
      try {
        await this.database.runWithRlsContext({ orgId }, run);
      } catch (error: unknown) {
        this.logger.warn(`Payment job ${name} failed for org ${orgId}: ${describe(error)}`);
      }
    }
  }
}

// Words an error for a log line
function describe(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error);
}
