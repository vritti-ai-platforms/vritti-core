import { purchasingOrgWorkspaceOf } from '@domain/supplier-item-prices/price-workspace';
import type { SupplierItemPurchasingOrgDto } from '@domain/supplier-items/dto/entity/supplier-item-purchasing-org.dto';
import { SetSupplierItemPurchasingOrgDto } from '@domain/supplier-items/dto/request/set-supplier-item-purchasing-org.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type NatsHeaders } from '@vritti/platform/tenancy';
import { RpcNatsHeaders } from '@vritti/platform/tenancy/nats';
import { PoSupplierItemsService } from './services/po-supplier-items.service';

@Controller()
export class PoSupplierItemsController {
  private readonly logger = new Logger(PoSupplierItemsController.name);

  constructor(private readonly service: PoSupplierItemsService) {}

  // Sets a supplier item's own lead time and minimum order in the purchasing org, for every site or one site; null
  // follows what it falls back to
  @MessagePattern({ cmd: 'po.suppliers.items.setPurchasingData' })
  setPurchasingData(
    @Payload() dto: SetSupplierItemPurchasingOrgDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.items.setPurchasingData — supplierItemId: ${dto.supplierItemId}`);
    return this.service.setPurchasingData(dto, purchasingOrgWorkspaceOf(headers));
  }

  // Returns a supplier item's own lead time and minimum order in the purchasing org, for every site or one site, beside
  // what it falls back to
  @MessagePattern({ cmd: 'po.suppliers.items.findPurchasingData' })
  findPurchasingData(
    @Payload() data: { supplierItemId: string; siteId?: string },
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SupplierItemPurchasingOrgDto> {
    this.logger.log(`po.suppliers.items.findPurchasingData — supplierItemId: ${data.supplierItemId}`);
    return this.service.findPurchasingData(data.supplierItemId, data.siteId ?? null, purchasingOrgWorkspaceOf(headers));
  }
}
