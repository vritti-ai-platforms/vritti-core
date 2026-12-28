import type { GoodsReceiptLotDto } from '@domain/goods-receipt-lots/dto/entity/goods-receipt-lot.dto';
import type { AddGoodsReceiptLotDto } from '@domain/goods-receipt-lots/dto/request/add-goods-receipt-lot.dto';
import type { UpdateGoodsReceiptLotDto } from '@domain/goods-receipt-lots/dto/request/update-goods-receipt-lot.dto';
import { GoodsReceiptLotsDomainService } from '@domain/goods-receipt-lots/services/goods-receipt-lots.service';
import type { GoodsReceiptItemContext } from '@domain/goods-receipts/repositories/goods-receipt-items.repository';
import { GoodsReceiptItemsDomainService } from '@domain/goods-receipts/services/goods-receipt-items.service';
import { PurchasesDomainRepository } from '@domain/purchases/repositories/purchases.repository';
import { UomConversionsDomainService } from '@domain/uom-conversions/services/uom-conversions.service';
import { Injectable } from '@nestjs/common';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { InboundDeliverySourceValues } from '@/db/schema';

@Injectable()
export class GoodsReceiptsLotsService {
  constructor(
    private readonly lotsService: GoodsReceiptLotsDomainService,
    private readonly itemsService: GoodsReceiptItemsDomainService,
    private readonly purchasesRepository: PurchasesDomainRepository,
    private readonly uomConversionsService: UomConversionsDomainService,
  ) {}

  // Adds a lot to an item of a draft receipt
  async addLot(dto: AddGoodsReceiptLotDto, leCurrencyCode: string): Promise<CreateResponseDto<GoodsReceiptLotDto>> {
    const item = await this.itemsService.findDraftContextOrThrow(dto.goodsReceiptId, dto.itemId);
    this.assertNotReceiveWithInvoice(item);
    const size = await this.uomConversionsService.measureBatch(item.inventoryItemId, dto.size ?? null);
    return this.lotsService.addLot(item, dto, size, leCurrencyCode);
  }

  // Changes a lot of an item of a draft receipt
  async updateLot(dto: UpdateGoodsReceiptLotDto, leCurrencyCode: string): Promise<SuccessResponseDto> {
    const item = await this.itemsService.findDraftContextOrThrow(dto.goodsReceiptId, dto.itemId);
    this.assertNotReceiveWithInvoice(item);
    const size = dto.size && (await this.uomConversionsService.measureBatch(item.inventoryItemId, dto.size));
    return this.lotsService.updateLot(item, dto, size, leCurrencyCode);
  }

  // Removes a lot from an item of a draft receipt
  async removeLot(goodsReceiptId: string, itemId: string, lotId: string): Promise<SuccessResponseDto> {
    const item = await this.itemsService.findDraftContextOrThrow(goodsReceiptId, itemId);
    this.assertNotReceiveWithInvoice(item);
    return this.lotsService.removeLot(item, lotId);
  }

  // Rejects a change to an item of a Receive with Invoice receipt, which is edited with its supplier invoice (409)
  private assertNotReceiveWithInvoice(item: GoodsReceiptItemContext): void {
    if (item.deliverySource !== InboundDeliverySourceValues.SUPPLIER_BILLING) return;
    this.purchasesRepository.rejectChangeOutside('This goods receipt', 'its supplier invoice in Receive with Invoice');
  }
}
