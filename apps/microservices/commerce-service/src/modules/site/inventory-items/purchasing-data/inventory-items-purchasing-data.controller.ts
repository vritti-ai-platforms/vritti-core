import type { SupplierItemPurchasingDataRowDto } from '@domain/supplier-items/dto/entity/supplier-item-purchasing-data-row.dto';
import { DeleteSitePurchasingDataDto } from '@domain/supplier-items/dto/request/delete-site-purchasing-data.dto';
import { SetSitePurchasingDataDto } from '@domain/supplier-items/dto/request/set-site-purchasing-data.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type NatsHeaders } from '@vritti/platform/tenancy';
import { RpcNatsHeaders } from '@vritti/platform/tenancy/nats';
import { InventoryItemsPurchasingDataService } from './services/inventory-items-purchasing-data.service';

// The site's purchasing data for one of its items: each supplier item's price, lead time and minimum order in a
// purchasing org serving the site, and the site's own lead time and minimum order
@Controller()
export class InventoryItemsPurchasingDataController {
  private readonly logger = new Logger(InventoryItemsPurchasingDataController.name);

  constructor(private readonly service: InventoryItemsPurchasingDataService) {}

  // Sets the site's own lead time and minimum order for a supplier item
  @MessagePattern({ cmd: 'site.inventoryItems.purchasingData.set' })
  set(@Payload() dto: SetSitePurchasingDataDto, @RpcNatsHeaders() headers: NatsHeaders): Promise<SuccessResponseDto> {
    this.logger.log(`site.inventoryItems.purchasingData.set — supplierItemId: ${dto.supplierItemId}`);
    return this.service.set(dto, headers);
  }

  // Lists the item's supplier items with their terms at the site in the context's purchasing org
  @MessagePattern({ cmd: 'site.inventoryItems.purchasingData.table' })
  findForTable(
    @Payload() data: { inventoryItemId: string } & TableState,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<{ result: SupplierItemPurchasingDataRowDto[]; count: number }> {
    const { inventoryItemId, ...state } = data;
    this.logger.log(`site.inventoryItems.purchasingData.table — inventoryItemId: ${inventoryItemId}`);
    return this.service.findForTable(inventoryItemId, state, headers);
  }

  // Removes the site's own lead time and minimum order for a supplier item
  @MessagePattern({ cmd: 'site.inventoryItems.purchasingData.delete' })
  delete(
    @Payload() dto: DeleteSitePurchasingDataDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`site.inventoryItems.purchasingData.delete — supplierItemId: ${dto.supplierItemId}`);
    return this.service.delete(dto, headers);
  }
}
