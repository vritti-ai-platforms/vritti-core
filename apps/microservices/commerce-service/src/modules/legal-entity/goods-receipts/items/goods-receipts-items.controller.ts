import type { GoodsReceiptItemDto } from '@domain/goods-receipts/dto/entity/goods-receipt-item.dto';
import type { GoodsReceiptTreeNode } from '@domain/goods-receipts/dto/entity/goods-receipt-tree.dto';
import { UpdateGoodsReceiptItemDto } from '@domain/goods-receipts/dto/request/update-goods-receipt-item.dto';
import { GoodsReceiptItemsDomainService } from '@domain/goods-receipts/services/goods-receipt-items.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { RpcLeCurrencyCode } from '@vritti/platform/tenancy/nats';
import type { GoodsReceiptItemQuantsWithDisplayDto } from '@/modules/site/goods-receipts/items/dto/entity/goods-receipt-item-quants-with-display.dto';
import type { GoodsReceiptItemsCostWithDisplayDto } from '@/modules/site/goods-receipts/items/dto/entity/goods-receipt-items-cost-with-display.dto';
import { GoodsReceiptsItemsService } from '@/modules/site/goods-receipts/items/services/goods-receipts-items.service';

@Controller()
export class LeGoodsReceiptsItemsController {
  private readonly logger = new Logger(LeGoodsReceiptsItemsController.name);

  constructor(
    private readonly itemsService: GoodsReceiptItemsDomainService,
    private readonly service: GoodsReceiptsItemsService,
  ) {}

  // Changes the received or rejected quantity of a goods receipt item
  @MessagePattern({ cmd: 'le.goodsReceipts.updateItem' })
  updateItem(@Payload() dto: UpdateGoodsReceiptItemDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.goodsReceipts.updateItem — item: ${dto.itemId}`);
    return this.service.updateItem(dto);
  }

  // Returns one item of a goods receipt
  @MessagePattern({ cmd: 'le.goodsReceipts.itemById' })
  itemById(
    @Payload() data: { goodsReceiptId: string; itemId: string },
    @RpcLeCurrencyCode() leCurrencyCode: string,
  ): Promise<GoodsReceiptItemDto> {
    this.logger.log(`le.goodsReceipts.itemById — item: ${data.itemId}`);
    return this.itemsService.findById(data.goodsReceiptId, data.itemId, leCurrencyCode);
  }

  // Returns one page of a goods receipt's items
  @MessagePattern({ cmd: 'le.goodsReceipts.itemsTable' })
  itemsTable(
    @Payload() data: { goodsReceiptId: string } & TableState,
    @RpcLeCurrencyCode() leCurrencyCode: string,
  ): Promise<{ result: GoodsReceiptItemDto[]; count: number }> {
    this.logger.log(`le.goodsReceipts.itemsTable — receipt: ${data.goodsReceiptId}`);
    const { goodsReceiptId, ...state } = data;
    return this.itemsService.findForTable(goodsReceiptId, state, leCurrencyCode);
  }

  // Returns a goods receipt's items with their lots and lines as a tree
  @MessagePattern({ cmd: 'le.goodsReceipts.tree' })
  tree(@Payload() data: { goodsReceiptId: string }): Promise<GoodsReceiptTreeNode[]> {
    this.logger.log(`le.goodsReceipts.tree — receipt: ${data.goodsReceiptId}`);
    return this.itemsService.findTree(data.goodsReceiptId);
  }

  // Returns the inventory items counted on a goods receipt
  @MessagePattern({ cmd: 'le.goodsReceipts.inventoryItemIds' })
  inventoryItemIds(@Payload() data: { goodsReceiptId: string }): Promise<string[]> {
    this.logger.log(`le.goodsReceipts.inventoryItemIds — receipt: ${data.goodsReceiptId}`);
    return this.itemsService.findInventoryItemIds(data.goodsReceiptId);
  }

  // Returns the provisional cost of a goods receipt's items in the legal entity's currency
  @MessagePattern({ cmd: 'le.goodsReceipts.itemsCost' })
  itemsCost(
    @Payload() data: { goodsReceiptId: string },
    @RpcLeCurrencyCode() leCurrencyCode: string,
  ): Promise<GoodsReceiptItemsCostWithDisplayDto> {
    this.logger.log(`le.goodsReceipts.itemsCost — receipt: ${data.goodsReceiptId}`);
    return this.service.findItemsCost(data.goodsReceiptId, leCurrencyCode);
  }

  // Returns the quants a posted goods receipt item landed in, with their cost
  @MessagePattern({ cmd: 'le.goodsReceipts.itemQuants' })
  itemQuants(
    @Payload() data: { goodsReceiptId: string; itemId: string },
  ): Promise<GoodsReceiptItemQuantsWithDisplayDto> {
    this.logger.log(`le.goodsReceipts.itemQuants — item: ${data.itemId}`);
    return this.service.findItemQuants(data.itemId);
  }

  // Removes an item from a goods receipt
  @MessagePattern({ cmd: 'le.goodsReceipts.removeItem' })
  removeItem(@Payload() data: { goodsReceiptId: string; itemId: string }): Promise<SuccessResponseDto> {
    this.logger.log(`le.goodsReceipts.removeItem — item: ${data.itemId}`);
    return this.service.removeItem(data.goodsReceiptId, data.itemId);
  }
}
