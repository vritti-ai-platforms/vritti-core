import { AppDomainService } from '@domain/app/services/app.service';
import { Injectable, Logger } from '@nestjs/common';
import type { App } from '@/db/schema';
import { LegalEntityPartiesGatewayService } from '@/modules/commerce-gateway/org-api/legal-entity-parties/services/legal-entity-parties-gateway.service';

@Injectable()
export class AppService {
  private readonly logger = new Logger(AppService.name);

  constructor(
    private readonly appService: AppDomainService,
    private readonly legalEntityPartiesService: LegalEntityPartiesGatewayService,
  ) {}

  // Deletes an app, then its payout channels in commerce without failing the delete that already happened
  async delete(app: App): Promise<void> {
    await this.appService.delete(app);
    try {
      await this.legalEntityPartiesService.payoutChannelsDeleteByScope({ appId: app.id });
    } catch (error: unknown) {
      this.logger.warn(
        `Payout channels of deleted app ${app.id} were not removed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
}
