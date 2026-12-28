import type { GoodsReceiptLineDto } from '@domain/goods-receipt-lines/dto/entity/goods-receipt-line.dto';
import type { AddGoodsReceiptLineDto } from '@domain/goods-receipt-lines/dto/request/add-goods-receipt-line.dto';
import type { UpdateGoodsReceiptLineDto } from '@domain/goods-receipt-lines/dto/request/update-goods-receipt-line.dto';
import {
  GoodsReceiptLinesDomainService,
  type LineQuantity,
} from '@domain/goods-receipt-lines/services/goods-receipt-lines.service';
import type { GoodsReceiptItemContext } from '@domain/goods-receipts/repositories/goods-receipt-items.repository';
import { GoodsReceiptItemsDomainService } from '@domain/goods-receipts/services/goods-receipt-items.service';
import { PurchasesDomainRepository } from '@domain/purchases/repositories/purchases.repository';
import { UomConversionsDomainService } from '@domain/uom-conversions/services/uom-conversions.service';
import { Injectable } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import { ValidationException } from '@vritti/api-sdk/exceptions';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { InboundDeliverySourceValues, UomSizeKindValues } from '@/db/schema';
import type { GoodsReceiptLineWithDisplayDto } from '../dto/entity/goods-receipt-line-with-display.dto';

@Injectable()
export class GoodsReceiptsLinesService {
  constructor(
    private readonly linesService: GoodsReceiptLinesDomainService,
    private readonly itemsService: GoodsReceiptItemsDomainService,
    private readonly uomConversionsService: UomConversionsDomainService,
    private readonly purchasesRepository: PurchasesDomainRepository,
  ) {}

  // Adds a line to an item of a draft receipt, with its quantity in the item's stock unit too; a line of an item counted
  // in pieces holds whole pieces of its lot
  async addLine(dto: AddGoodsReceiptLineDto): Promise<CreateResponseDto<GoodsReceiptLineDto>> {
    const item = await this.itemsService.findDraftContextOrThrow(dto.goodsReceiptId, dto.itemId);
    this.assertNotReceiveWithInvoice(item);
    const { quantity, pieces, ...placement } = dto;
    const held = await this.lineQuantity(item, dto.goodsReceiptLotId ?? null, { quantity, pieces });
    return this.linesService.addLine(item, placement, held);
  }

  // Changes a line of an item of a draft receipt, working its quantity out again when it, its pieces or its lot changed
  async updateLine(dto: UpdateGoodsReceiptLineDto): Promise<SuccessResponseDto> {
    const item = await this.itemsService.findDraftContextOrThrow(dto.goodsReceiptId, dto.itemId);
    this.assertNotReceiveWithInvoice(item);
    const { quantity, pieces, ...placement } = dto;
    if (quantity === undefined && pieces === undefined && dto.goodsReceiptLotId === undefined) {
      return this.linesService.updateLine(item, placement, undefined);
    }
    const line = await this.linesService.findOnItemOrThrow(item.id, dto.lineId);
    const lotId = dto.goodsReceiptLotId === undefined ? line.goodsReceiptLotId : dto.goodsReceiptLotId;
    const held = await this.lineQuantity(
      item,
      lotId,
      { quantity: quantity ?? line.quantity, pieces: pieces ?? line.packQty ?? undefined },
      line.id,
    );
    return this.linesService.updateLine(item, placement, held);
  }

  // Returns one page of a receipt item's lines, narrowed to one of its lots when given, each primary-unit quantity also in
  // the item's display unit
  async findForTable(
    itemId: string,
    state: TableState,
    lotId?: string,
  ): Promise<{ result: GoodsReceiptLineWithDisplayDto[]; count: number }> {
    const { result, count } = await this.linesService.findForTable(itemId, state, lotId);
    return {
      result: result.map(({ displayUnitRatios, ...line }) => ({
        ...line,
        display: this.uomConversionsService.toDisplayUomQuantities(
          { primaryUomQty: line.primaryUomQty },
          displayUnitRatios,
        ),
      })),
      count,
    };
  }

  // Removes a line from an item of a draft receipt
  async removeLine(goodsReceiptId: string, itemId: string, lineId: string): Promise<SuccessResponseDto> {
    const item = await this.itemsService.findDraftContextOrThrow(goodsReceiptId, itemId);
    this.assertNotReceiveWithInvoice(item);
    return this.linesService.removeLine(item, lineId);
  }

  // Works out what a line holds: whole pieces of its lot for an item counted in them, else the quantity converted
  private async lineQuantity(
    item: GoodsReceiptItemContext,
    lotId: string | null,
    entered: { quantity?: number; pieces?: number },
    excludeLineId?: string,
  ): Promise<LineQuantity> {
    const unitByBatch = await this.uomConversionsService.findUnitByBatch(item.inventoryItemId);
    if (unitByBatch?.sizeKind === UomSizeKindValues.PIECES_BY_BATCH) {
      const lot = lotId === null ? null : await this.linesService.findUnplaced(item.id, lotId, excludeLineId);
      if (!lot) {
        throw new ValidationException({
          label: 'Lot Not Measured',
          detail: `Pick the lot this line holds, with how many ${unitByBatch.symbol} it has and what they weigh.`,
          errors: [{ field: 'goodsReceiptLotId', message: 'Pick a measured lot' }],
        });
      }
      return this.uomConversionsService.countPieces(
        item.inventoryItemId,
        { uomId: item.uomId, ...entered, field: 'quantity' },
        lot.size,
        lot.held,
      );
    }
    if (entered.quantity === undefined || entered.pieces !== undefined) {
      throw new ValidationException({
        label: 'Not Counted in Pieces',
        detail: 'This item is not counted in pieces of its own weight. Enter its quantity.',
        errors: [{ field: 'quantity', message: 'Enter the quantity' }],
      });
    }
    const primaryUomQty = await this.uomConversionsService.toPrimaryUomQuantity(
      item.inventoryItemId,
      item.uomId,
      entered.quantity,
    );
    return { quantity: entered.quantity, primaryUomQty, pieces: null };
  }

  // Rejects a change to an item of a Receive with Invoice receipt, which is edited with its supplier invoice (409)
  private assertNotReceiveWithInvoice(item: GoodsReceiptItemContext): void {
    if (item.deliverySource !== InboundDeliverySourceValues.SUPPLIER_BILLING) return;
    this.purchasesRepository.rejectChangeOutside('This goods receipt', 'its supplier invoice in Receive with Invoice');
  }
}
