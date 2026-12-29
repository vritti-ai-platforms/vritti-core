import { assertServingPurchasingOrg } from '@domain/supplier-item-prices/price-workspace';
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

  // Returns the supplier options of a purchasing org serving the site in the request's mode: for an order, a delivery,
  // a receipt or an invoice, or priced for an item in a unit
  @MessagePattern({ cmd: 'site.suppliers.select' })
  select(
    @SelectModePayload(SITE_SUPPLIER_SELECT_MODES) query: SelectModeQueryOf<typeof SITE_SUPPLIER_SELECT_MODES>,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SelectQueryResult> {
    this.logger.log(`site.suppliers.select — ${query.mode}`);
    assertServingPurchasingOrg(headers, query.purchasingOrganizationId);
    return this.service.findForSelect(
      { siteId: headers.siteId, purchasingOrgId: query.purchasingOrganizationId },
      query,
    );
  }
}
