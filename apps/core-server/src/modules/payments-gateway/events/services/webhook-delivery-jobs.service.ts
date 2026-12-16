import { WebhookDeliveryDomainService } from '@domain/app-webhook/services/webhook-delivery.service';
import { OrganizationDomainRepository } from '@domain/organization/repositories/organization.repository';
import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';

const DELIVERY_WORKER_MS = 30_000;

@Injectable()
export class WebhookDeliveryJobsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(WebhookDeliveryJobsService.name);
  private timer: NodeJS.Timeout | null = null;
  private running = false;

  constructor(
    private readonly organizationRepository: OrganizationDomainRepository,
    private readonly primaryDb: PrimaryDatabaseService,
    private readonly deliveries: WebhookDeliveryDomainService,
  ) {}

  // Starts the delivery worker, except in test processes
  onModuleInit(): void {
    if (process.env.NODE_ENV === 'test') return;
    this.timer = setInterval(() => {
      this.deliverWebhooks().catch((error: unknown) =>
        this.logger.error(`Webhook delivery worker crashed: ${describe(error)}`),
      );
    }, DELIVERY_WORKER_MS);
    // A pending tick must not keep the process alive through shutdown
    this.timer.unref();
    this.logger.log('Webhook delivery worker started');
  }

  // Stops the delivery worker
  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  // Sends each organization's due outbound webhooks, skipping the tick while the previous run is still going
  async deliverWebhooks(): Promise<void> {
    if (this.running) {
      this.logger.debug('Webhook delivery worker still running — skipping this tick');
      return;
    }
    this.running = true;
    try {
      const organizations = await this.organizationRepository.findAll();
      for (const organization of organizations) {
        await this.deliverForOrganization(organization.id);
      }
    } finally {
      this.running = false;
    }
  }

  // Sends one organization's due webhooks under its RLS context, so one failing organization never stops the loop
  private async deliverForOrganization(orgId: string): Promise<void> {
    try {
      await this.primaryDb.runWithRlsContext({ orgId }, () => this.deliveries.deliverDue(orgId));
    } catch (error: unknown) {
      this.logger.warn(`Webhook delivery worker failed for org ${orgId}: ${describe(error)}`);
    }
  }
}

// Describes an error for a log line
function describe(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (error && typeof error === 'object' && 'message' in error) return String((error as { message: unknown }).message);
  return String(error);
}
