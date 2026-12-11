import { purchasingOrgWorkspaceOf } from '@domain/supplier-item-prices/price-workspace';
import type { SupplierItemPurchasingDataRowDto } from '@domain/supplier-items/dto/entity/supplier-item-purchasing-data-row.dto';
import { BulkSetSupplierItemPurchasingDataDto } from '@domain/supplier-items/dto/request/bulk-set-supplier-item-purchasing-data.dto';
import { DeleteSupplierItemPurchasingDataDto } from '@domain/supplier-items/dto/request/delete-supplier-item-purchasing-data.dto';
import { SetSupplierItemPurchasingDataDto } from '@domain/supplier-items/dto/request/set-supplier-item-purchasing-data.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type NatsHeaders } from '@vritti/platform/tenancy';
import { RpcNatsHeaders } from '@vritti/platform/tenancy/nats';
import { PoSupplierItemsService } from './services/po-supplier-items.service';

@Controller()
export class PoSupplierItemsController {
  private readonly logger = new Logger(PoSupplierItemsController.name);

  constructor(private readonly service: PoSupplierItemsService) {}

  // Sets a supplier item's own lead time and minimum order, for every site or one site
  @MessagePattern({ cmd: 'po.suppliers.items.set' })
  set(
    @Payload() dto: SetSupplierItemPurchasingDataDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.items.set — supplierItemId: ${dto.supplierItemId}`);
    return this.service.set(dto, purchasingOrgWorkspaceOf(headers));
  }

  // Sets the supplier's items' own lead time or minimum order, for every site or one site
  @MessagePattern({ cmd: 'po.suppliers.items.bulkSet' })
  bulkSet(
    @Payload() dto: BulkSetSupplierItemPurchasingDataDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.items.bulkSet — supplierId: ${dto.supplierId}, rows: ${dto.targets.length}`);
    return this.service.bulkSet(dto, purchasingOrgWorkspaceOf(headers));
  }

  // Returns one page of the supplier's items with the lead time and minimum order in force at the table's site
  @MessagePattern({ cmd: 'po.suppliers.items.table' })
  table(
    @Payload() data: { supplierId: string } & TableState,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<{ result: SupplierItemPurchasingDataRowDto[]; count: number }> {
    const { supplierId, ...state } = data;
    this.logger.log(`po.suppliers.items.table — supplierId: ${supplierId}`);
    return this.service.findForTable(supplierId, state, purchasingOrgWorkspaceOf(headers));
  }

  // Removes the supplier's items' purchasing data records, each at one site or every site, so they fall back
  @MessagePattern({ cmd: 'po.suppliers.items.delete' })
  delete(
    @Payload() dto: DeleteSupplierItemPurchasingDataDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.items.delete — supplierId: ${dto.supplierId}, rows: ${dto.targets.length}`);
    return this.service.delete(dto, purchasingOrgWorkspaceOf(headers));
  }
}
