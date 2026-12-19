import { Injectable, Logger } from '@nestjs/common';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { ScopedNatsClientService } from '@/services/scoped-nats-client.service';

@Injectable()
export class InternalSupplierCodesGatewayService {
  private readonly logger = new Logger(InternalSupplierCodesGatewayService.name);

  constructor(private readonly nats: ScopedNatsClientService) {}

  // Gives the site's internal supplier the site's new code, once the site has it
  setSiteCode(orgId: string, siteId: string, code: string): Promise<SuccessResponseDto> {
    this.logger.log(`org.suppliers.setSiteCode — site ${siteId}, code ${code}`);
    return this.nats.send({ orgId }, 'commerce', 'org.suppliers.setSiteCode', { siteId, code });
  }

  // Refuses a new site code another supplier has while the site is an internal supplier, asked before the site changes
  async assertSiteCodeFree(orgId: string, siteId: string, code: string): Promise<void> {
    this.logger.log(`org.suppliers.assertSiteCodeFree — site ${siteId}, code ${code}`);
    await this.nats.send<SuccessResponseDto>({ orgId }, 'commerce', 'org.suppliers.assertSiteCodeFree', {
      siteId,
      code,
    });
  }
}
