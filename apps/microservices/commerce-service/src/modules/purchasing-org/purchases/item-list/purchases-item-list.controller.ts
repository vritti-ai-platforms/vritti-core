import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type NatsHeaders, type NatsSiteContext } from '@vritti/platform/tenancy';
import { RpcNatsHeaders, RpcSiteContexts } from '@vritti/platform/tenancy/nats';
import type { PurchaseItemListRowDto } from './dto/entity/purchase-item-list-row.dto';
import { OrderListedAllocationsDto } from './dto/request/order-listed-allocations.dto';
import { ReleaseListedItemsDto } from './dto/request/release-listed-items.dto';
import { PurchasesItemListService } from './services/purchases-item-list.service';

@Controller()
export class PurchasesItemListController {
  private readonly logger = new Logger(PurchasesItemListController.name);

  constructor(private readonly service: PurchasesItemListService) {}

  // Puts the picked released allocations onto the open draft POs of their items' sites, suppliers, groups and currencies
  @MessagePattern({ cmd: 'po.purchases.itemList.order' })
  order(
    @Payload() dto: OrderListedAllocationsDto,
    @RpcSiteContexts() sites: NatsSiteContext[],
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchases.itemList.order — allocations: ${dto.allocationIds.length}`);
    return this.service.order(dto, {
      sites,
      siteTaxContexts: dto.siteTaxContexts,
      userId: headers.userId || null,
      purchasingGroupIds: headers.purchasingGroupIds || undefined,
    });
  }

  // Releases the picked items for ordering across the purchasing organization's purchases
  @MessagePattern({ cmd: 'po.purchases.itemList.release' })
  release(
    @Payload() dto: ReleaseListedItemsDto,
    @RpcSiteContexts() sites: NatsSiteContext[],
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchases.itemList.release — items: ${dto.purchaseItemIds.length}`);
    return this.service.release(dto, {
      sites,
      siteTaxContexts: dto.siteTaxContexts,
      userId: headers.userId || null,
      purchasingGroupIds: headers.purchasingGroupIds || undefined,
    });
  }

  // Returns one page of the purchasing organization's purchase items across its Open purchases, one row per allocation
  @MessagePattern({ cmd: 'po.purchases.itemList.table' })
  table(
    @Payload() state: TableState,
    @RpcSiteContexts() sites: NatsSiteContext[],
  ): Promise<{ result: PurchaseItemListRowDto[]; count: number }> {
    this.logger.log('po.purchases.itemList.table');
    return this.service.findForTable(state, sites);
  }
}
