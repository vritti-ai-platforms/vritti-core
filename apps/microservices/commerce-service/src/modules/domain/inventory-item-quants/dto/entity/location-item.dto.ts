import Decimal from '@vritti/api-sdk/decimal';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type { DisplayUnitRatios } from '@/db/schema';
import type { LocationItemRow } from '../../repositories/inventory-item-quants.repository';

export class LocationItemDto {
  inventoryItemId: string;
  itemName: string;
  itemSku: string;
  uomSymbol: string;
  totalQuantity: number;
  availableQuantity: number;
  totalValue: CurrencyAmountDto | null;
  batchCount: number;
  packQty: number | null;
  availablePackQty: number | null;
  packUomSymbol: string | null;
  displayUnitRatios: DisplayUnitRatios;

  // Maps a grouped per-item row. availableQuantity = total − reserved; totalValue is the quantity at the site's
  // valuation price — or what its batches carry, for an item valued per batch or never valued — null when no cost
  // currency is known.
  static from(row: LocationItemRow): LocationItemDto {
    const dto = new LocationItemDto();
    dto.inventoryItemId = row.inventoryItemId;
    dto.itemName = row.itemName;
    dto.itemSku = row.itemSku;
    dto.uomSymbol = row.uomSymbol;
    dto.totalQuantity = row.totalQuantity;
    dto.availableQuantity = row.totalQuantity - row.reservedQuantity;
    const value =
      row.valuedPerBatch || row.valuationPrice === null
        ? row.batchValueMinor
        : BigInt(new Decimal(row.totalQuantity).times(row.valuationPrice.toString()).toFixed(0, Decimal.ROUND_HALF_UP));
    dto.totalValue = row.costCurrency ? CurrencyAmountDto.from(value, row.costCurrency) : null;
    dto.batchCount = row.batchCount;
    dto.packQty = row.packQty;
    dto.availablePackQty = row.availablePackQty;
    dto.packUomSymbol = row.packUomSymbol;
    dto.displayUnitRatios = row.displayUnitRatios;
    return dto;
  }
}
