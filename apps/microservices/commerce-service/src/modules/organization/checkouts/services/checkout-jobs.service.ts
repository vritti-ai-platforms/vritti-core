import { CheckoutsDomainRepository } from '@domain/checkouts/repositories/checkouts.repository';
import { CheckoutsDomainService } from '@domain/checkouts/services/checkouts.service';
import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { workspaceOf } from '@/common/clients/workspace-headers';

const EXPIRY_INTERVAL_MS = 5 * 60_000;
const EXPIRY_BATCH = 100;

@Injectable()
export class CheckoutJobsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(CheckoutJobsService.name);
  private timer: NodeJS.Timeout | null = null;
  private running = false;

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly checkoutsRepository: CheckoutsDomainRepository,
    private readonly checkoutsService: CheckoutsDomainService,
  ) {}

  // Starts the checkout expiry timer, which never keeps the process alive and stays off under test
  onModuleInit(): void {
    if (process.env.NODE_ENV === 'test') return;
    this.timer = setInterval(() => {
      this.expireStaleCheckouts().catch((error: unknown) =>
        this.logger.error(`Checkout expiry job crashed: ${messageOf(error)}`),
      );
    }, EXPIRY_INTERVAL_MS);
    this.timer.unref();
    this.logger.log('Checkout expiry job started');
  }

  // Stops the checkout expiry timer
  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  // Expires the open checkouts whose window closed unpaid, organization by organization, unless a run is still going
  async expireStaleCheckouts(): Promise<void> {
    if (this.running) {
      this.logger.debug('Checkout expiry job still running — skipping this tick');
      return;
    }
    this.running = true;
    try {
      const organizationIds = await this.checkoutsRepository.findOrganizationsWithExpired();
      for (const orgId of organizationIds) {
        try {
          await this.database.runWithRlsContext(workspaceOf(orgId), () =>
            this.checkoutsService.expireStale(EXPIRY_BATCH),
          );
        } catch (error: unknown) {
          this.logger.warn(`Checkout expiry failed for org ${orgId}: ${messageOf(error)}`);
        }
      }
    } finally {
      this.running = false;
    }
  }
}

// Returns an error's message, whatever was thrown
function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
