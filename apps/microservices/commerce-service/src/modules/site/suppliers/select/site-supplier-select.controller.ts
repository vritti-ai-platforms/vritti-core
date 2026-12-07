import { standardPurchasingOrgIdOf } from '@domain/supplier-item-prices/price-workspace';
import { SITE_SUPPLIER_SELECT_MODES } from '@domain/supplier-terms/dto/request/site-supplier-select-query.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern } from '@nestjs/microservices';
import { SelectModePayload } from '@vritti/api-sdk/nats';
import type { SelectModeQueryOf, SelectQueryResult } from '@vritti/api-sdk/select';
import { type NatsHeaders } from '@vritti/platform/tenancy';
import { RpcNatsHeaders } from '@vritti/platform/tenancy/nats';
import { SiteSupplierSelectService } from './services/site-supplier-select.service';

@Controller()
export class SiteSupplierSelectController {
  private readonly logger = new Logger(SiteSupplierSelectController.name);

  constructor(private readonly service: SiteSupplierSelectService) {}

  // Returns the site's supplier options in the request's mode: plain, or priced for an item in a unit
  @MessagePattern({ cmd: 'site.suppliers.select' })
  select(
    @SelectModePayload(SITE_SUPPLIER_SELECT_MODES) query: SelectModeQueryOf<typeof SITE_SUPPLIER_SELECT_MODES>,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SelectQueryResult> {
    this.logger.log(`site.suppliers.select — ${query.mode}`);
    return this.service.findForSelect(
      { siteId: headers.siteId, purchasingOrgId: standardPurchasingOrgIdOf(headers) },
      query,
    );
  }
}
