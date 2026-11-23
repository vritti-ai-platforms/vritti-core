import { OrderPurchaseAllocationsDto } from '@domain/purchases/dto/request/order-purchase-allocations.dto';
import { ReleaseListedPurchaseItemsDto } from '@domain/purchases/dto/request/release-listed-purchase-items.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CurrencyCode } from '@vritti/api-sdk/money';
import { type NatsHeaders, RpcLeCurrencyCode, RpcNatsHeaders } from '@vritti/api-sdk/nats';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { PurchaseItemListRowDto } from './dto/entity/purchase-item-list-row.dto';
import { PurchasesItemListService } from './services/purchases-item-list.service';

@Controller()
export class PurchasesItemListController {
  private readonly logger = new Logger(PurchasesItemListController.name);

  constructor(private readonly service: PurchasesItemListService) {}

  // Puts the picked released allocations onto their suppliers' open draft POs at the site
  @MessagePattern({ cmd: 'site.purchases.itemList.order' })
  order(
    @Payload() dto: OrderPurchaseAllocationsDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`site.purchases.itemList.order — allocations: ${dto.allocationIds.length}`);
    return this.service.order(dto, {
      leCurrencyCode: headers.leCurrencyCode,
      siteTimezone: headers.siteTimezone || undefined,
      userId: headers.userId || null,
    });
  }

  // Releases the picked items for ordering across the site's purchases
  @MessagePattern({ cmd: 'site.purchases.itemList.release' })
  release(
    @Payload() dto: ReleaseListedPurchaseItemsDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`site.purchases.itemList.release — items: ${dto.purchaseItemIds.length}`);
    return this.service.release(dto, {
      leCurrencyCode: headers.leCurrencyCode,
      siteTimezone: headers.siteTimezone || undefined,
      userId: headers.userId || null,
    });
  }

  // Returns one page of the site's purchase items across its Open purchases, one row per allocation
  @MessagePattern({ cmd: 'site.purchases.itemList.table' })
  table(
    @Payload() state: TableState,
    @RpcLeCurrencyCode() leCurrencyCode: string,
  ): Promise<{ result: PurchaseItemListRowDto[]; count: number }> {
    this.logger.log('site.purchases.itemList.table');
    return this.service.findForTable(state, leCurrencyCode as CurrencyCode);
  }
}
