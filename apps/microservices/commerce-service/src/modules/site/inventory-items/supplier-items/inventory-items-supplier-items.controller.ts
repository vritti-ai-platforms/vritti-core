import { servingContextPurchasingOrgId } from '@domain/supplier-item-prices/price-workspace';
import { SupplierItemsDomainService } from '@domain/supplier-items/services/supplier-items.service';
import type { InventoryItemSupplierDto } from '@domain/suppliers/dto/entity/supplier.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { type NatsHeaders } from '@vritti/platform/tenancy';
import { RpcNatsHeaders } from '@vritti/platform/tenancy/nats';

@Controller()
export class InventoryItemsSupplierItemsController {
  private readonly logger = new Logger(InventoryItemsSupplierItemsController.name);

  constructor(private readonly service: SupplierItemsDomainService) {}

  // The item's supplier items for the mobile feed, with their terms at the site in the purchasing org it names (none
  // without one)
  @MessagePattern({ cmd: 'site.inventoryItems.suppliersFeed' })
  async suppliersFeed(
    @Payload() data: { inventoryItemId: string; limit: number; cursor?: string; purchasingOrganizationId?: string },
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<{
    edges: { cursor: string; node: InventoryItemSupplierDto }[];
    pageInfo: { hasNextPage: boolean; endCursor: string | null };
  }> {
    this.logger.log(`inventoryItems.suppliersFeed — inventoryItemId: ${data.inventoryItemId}`);
    const purchasingOrgId = servingContextPurchasingOrgId(headers, data.purchasingOrganizationId ?? null);
    return this.service.findSuppliersFeed(
      data.inventoryItemId,
      data.limit,
      { siteId: headers.siteId, purchasingOrgId },
      data.cursor,
    );
  }
}
