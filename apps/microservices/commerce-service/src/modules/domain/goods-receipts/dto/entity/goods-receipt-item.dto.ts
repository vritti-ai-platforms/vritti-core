import { ContentPriceViewDto } from '@domain/uom-conversions/dto/entity/content-price-view.dto';
import Decimal from '@vritti/api-sdk/decimal';
import { CurrencyAmountDto, type CurrencyCode, minorToMajor } from '@vritti/api-sdk/money';
import { pluralize } from '@vritti/api-sdk/pluralize';
import { differenceInCalendarDays, parseISO } from 'date-fns';
import {
  completesDelivery,
  type InventoryTracking,
  lotMrpDiffers,
  mrpPerPrimaryUnit,
  type ReceiptDeliveryCompletion,
} from '@/db/schema';
import type { GoodsReceiptItemRow } from '../../repositories/goods-receipt-items.repository';
import { MIN_SHELF_LIFE_DAYS } from '../../services/goods-receipts.service';

export const GoodsReceiptItemFlagCodeValues = {
  OVER_RECEIVED: 'OVER_RECEIVED',
  SHORT_EXPIRY: 'SHORT_EXPIRY',
  REJECTED: 'REJECTED',
  MRP_DIFFERS: 'MRP_DIFFERS',
} as const;

export type GoodsReceiptItemFlagCode =
  (typeof GoodsReceiptItemFlagCodeValues)[keyof typeof GoodsReceiptItemFlagCodeValues];

export class GoodsReceiptItemFlagDto {
  code: GoodsReceiptItemFlagCode;
  detail: string;
}

export class GoodsReceiptItemDto {
  id: string;
  goodsReceiptId: string;
  purchaseOrderItemId: string;
  inboundDeliveryLineId: string;
  inventoryItemId: string;
  inventoryItemName: string;
  inventoryItemTracking: InventoryTracking;
  uomId: string;
  uomSymbol: string;
  uomDecimals: number;
  primaryUomSymbol: string;
  receivedQty: number;
  rejectedQuantity: number;
  receivedPrimaryQty: number;
  rejectedPrimaryQty: number;
  // Lost or damaged on its way from another of our sites, written off when the receipt is posted
  writtenOffQuantity: number;
  writtenOffPrimaryQty: number;
  acceptedQty: number;
  distributedQty: number;
  orderedQty: number;
  expectedFreeQty: number;
  alreadyReceivedQty: number;
  poUnitPrice: CurrencyAmountDto;
  // What the order charges for the content of the goods, and how much content the lots received hold
  contentPrice: ContentPriceViewDto | null;
  contentQty: number | null;
  // What the PO line ordered the item at, per primary unit like a lot's MRP; null when it named none in the company's currency
  orderedMrp: CurrencyAmountDto | null;
  lotsCount: number;
  linesCount: number;
  unbalancedLinesCount: number;
  // Whether it completes the order line's delivery, and whether it does as it stands
  deliveryCompletion: ReceiptDeliveryCompletion;
  completesDelivery: boolean;
  flags: GoodsReceiptItemFlagDto[];
  createdAt: string;

  // Shapes an item and flags over-receipt, short shelf life, rejected goods and lots at another MRP than ordered — flags
  // never block the receipt
  static from(row: GoodsReceiptItemRow, leCurrencyCode: string): GoodsReceiptItemDto {
    // A primary quantity in the receipt unit, by the PO line's ordered-to-primary ratio
    const inLineUnit = (primaryQty: Decimal.Value) =>
      new Decimal(primaryQty).times(row.orderedQty).div(row.poPrimaryUomQty).toDecimalPlaces(3).toNumber();
    const acceptedQty = new Decimal(row.receivedQty).minus(row.rejectedQuantity);
    const expectedFreeQty = inLineUnit(row.poFreePrimaryQty);
    const alreadyReceivedQty = inLineUnit(row.alreadyAcceptedPrimaryQty);
    const receivedInAll = acceptedQty.plus(alreadyReceivedQty);
    const expectedInAll = new Decimal(row.orderedQty).plus(expectedFreeQty);

    const dueInAll = expectedInAll.minus(inLineUnit(row.poCancelledPrimaryQty));

    const flags: GoodsReceiptItemFlagDto[] = [];
    if (receivedInAll.gt(expectedInAll)) {
      flags.push({
        code: GoodsReceiptItemFlagCodeValues.OVER_RECEIVED,
        detail: `${receivedInAll.toString()} ${row.uomSymbol} received in all against ${expectedInAll.toString()} expected (${row.orderedQty} ordered + ${expectedFreeQty} free).`,
      });
    }
    if (row.earliestExpiryDate !== null) {
      const shelfLifeDays = differenceInCalendarDays(parseISO(row.earliestExpiryDate), parseISO(row.receivedDate));
      if (shelfLifeDays < MIN_SHELF_LIFE_DAYS) {
        flags.push({
          code: GoodsReceiptItemFlagCodeValues.SHORT_EXPIRY,
          detail: `Lot ${row.earliestExpiryLotNumber} had ${pluralize('day', shelfLifeDays, true)} of shelf life left on receipt; ${MIN_SHELF_LIFE_DAYS} are expected.`,
        });
      }
    }
    const orderedMrp = row.orderedMrpCurrencyCode === leCurrencyCode ? row.orderedMrp : null;
    const otherMrpLots =
      orderedMrp === null
        ? 0
        : row.lotMrps.filter((lotMrp) => lotMrpDiffers(BigInt(lotMrp), orderedMrp, row.orderedQty, row.poPrimaryUomQty))
            .length;
    if (orderedMrp !== null && otherMrpLots > 0) {
      flags.push({
        code: GoodsReceiptItemFlagCodeValues.MRP_DIFFERS,
        detail: `${pluralize('lot', otherMrpLots, true)} came at another MRP than the ${leCurrencyCode} ${minorToMajor(orderedMrp, leCurrencyCode as CurrencyCode)} per ${row.uomSymbol} ordered.`,
      });
    }
    if (row.rejectedQuantity > 0) {
      flags.push({
        code: GoodsReceiptItemFlagCodeValues.REJECTED,
        detail: `${row.rejectedQuantity} ${row.uomSymbol} rejected on receipt.`,
      });
    }

    const dto = new GoodsReceiptItemDto();
    dto.id = row.id;
    dto.goodsReceiptId = row.goodsReceiptId;
    dto.purchaseOrderItemId = row.purchaseOrderItemId;
    dto.inboundDeliveryLineId = row.inboundDeliveryLineId;
    dto.inventoryItemId = row.inventoryItemId;
    dto.inventoryItemName = row.inventoryItemName ?? '';
    dto.inventoryItemTracking = row.inventoryItemTracking;
    dto.uomId = row.uomId;
    dto.uomSymbol = row.uomSymbol;
    dto.uomDecimals = row.uomDecimals;
    dto.primaryUomSymbol = row.primaryUomSymbol;
    dto.receivedQty = row.receivedQty;
    dto.rejectedQuantity = row.rejectedQuantity;
    dto.receivedPrimaryQty = row.receivedPrimaryQty;
    dto.rejectedPrimaryQty = row.rejectedPrimaryQty;
    dto.writtenOffQuantity = row.writtenOffQuantity;
    dto.writtenOffPrimaryQty = row.writtenOffPrimaryQty;
    dto.acceptedQty = acceptedQty.toNumber();
    dto.distributedQty = row.distributedQty;
    dto.orderedQty = row.orderedQty;
    dto.expectedFreeQty = expectedFreeQty;
    dto.alreadyReceivedQty = alreadyReceivedQty;
    dto.poUnitPrice = CurrencyAmountDto.from(row.poUnitPrice, row.poCurrencyCode);
    dto.contentPrice = ContentPriceViewDto.from(
      { contentUnitPrice: row.poContentUnitPrice, contentUomSymbol: row.contentUomSymbol },
      row.poCurrencyCode,
    );
    dto.contentQty = row.contentQty;
    dto.orderedMrp =
      orderedMrp === null
        ? null
        : CurrencyAmountDto.from(
            BigInt(
              mrpPerPrimaryUnit(orderedMrp, row.orderedQty, row.poPrimaryUomQty)
                .toDecimalPlaces(0, Decimal.ROUND_HALF_UP)
                .toFixed(0),
            ),
            leCurrencyCode,
          );
    dto.lotsCount = row.lotsCount;
    dto.linesCount = row.linesCount;
    dto.unbalancedLinesCount = row.unbalancedLinesCount;
    dto.deliveryCompletion = row.deliveryCompletion;
    dto.completesDelivery = completesDelivery(
      row.deliveryCompletion,
      { due: dueInAll, accepted: receivedInAll },
      row.underDeliveryTolerancePct,
    );
    dto.flags = flags;
    dto.createdAt = row.createdAt.toISOString();
    return dto;
  }
}
