import type { SitePurchasingSettingsDto } from '@domain/site-purchasing-settings/dto/entity/site-purchasing-settings.dto';
import { UpdateSitePurchasingSettingsDto } from '@domain/site-purchasing-settings/dto/request/update-site-purchasing-settings.dto';
import { SitePurchasingSettingsDomainService } from '@domain/site-purchasing-settings/services/site-purchasing-settings.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type NatsSiteContext } from '@vritti/platform/tenancy';
import { RpcSiteContexts } from '@vritti/platform/tenancy/nats';

@Controller()
export class PurchasesSettingsController {
  private readonly logger = new Logger(PurchasesSettingsController.name);

  constructor(private readonly service: SitePurchasingSettingsDomainService) {}

  // Sets the purchasing rules of one of the purchasing organization's sites
  @MessagePattern({ cmd: 'po.purchases.settings.update' })
  update(
    @Payload() dto: UpdateSitePurchasingSettingsDto,
    @RpcSiteContexts() sites: NatsSiteContext[],
  ): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchases.settings.update — siteId: ${dto.siteId}`);
    const site = sites.find((candidate) => candidate.siteId === dto.siteId);
    if (!site) {
      throw new BadRequestException({
        label: 'Site Not In Purchasing Organization',
        detail: 'Purchasing rules can only be set for sites of this purchasing organization.',
        errors: [{ field: 'siteId', message: 'Not a site of this purchasing organization' }],
      });
    }
    return this.service.update(dto, site.legalEntityId);
  }

  // Returns the purchasing rules of each of the purchasing organization's sites, the defaults where none are set
  @MessagePattern({ cmd: 'po.purchases.settings.findForSites' })
  findForSites(@RpcSiteContexts() sites: NatsSiteContext[]): Promise<SitePurchasingSettingsDto[]> {
    this.logger.log(`po.purchases.settings.findForSites — sites: ${sites.length}`);
    return this.service.findForSites(sites.map((site) => site.siteId));
  }
}
