import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type { PriceInForceRow } from '../../repositories/supplier-item-prices.repository';
import { unitPriceAt, unitPriceRange } from '../../services/price-scales';
import { PriceScaleViewDto } from './supplier-item-price.dto';

// The purchase order a last-order price comes from
export class LastOrderRefDto {
  purchaseOrderId: string;
  poNumber: string;
  orderDate: string;
}

export class SupplierItemPriceInForceDto {
  // The unit price below the first quantity break
  unitPrice: CurrencyAmountDto;
  uomId: string;
  uomSymbol: string;
  schemeBuyQty: number | null;
  schemeFreeQty: number | null;
  // The price's quantity breaks, lowest quantity first, with the lowest and highest unit price across them
  scales: PriceScaleViewDto[];
  lowestUnitPrice: CurrencyAmountDto;
  highestUnitPrice: CurrencyAmountDto;
  // What one unit costs at the quantity asked for; null when none was given
  quantityUnitPrice: CurrencyAmountDto | null;
  // The purchase order the price is read from when the item has no price in force and this is what the site last
  // ordered it at; null for a price in force
  lastOrder: LastOrderRefDto | null;

  // Maps a price in force to the DTO, priced for the quantity when one is given
  static from(
    row: PriceInForceRow,
    quantity?: number,
    lastOrder: LastOrderRefDto | null = null,
  ): SupplierItemPriceInForceDto {
    const dto = new SupplierItemPriceInForceDto();
    const range = unitPriceRange(row);
    dto.unitPrice = CurrencyAmountDto.from(row.unitPrice, row.currencyCode);
    dto.uomId = row.uomId;
    dto.uomSymbol = row.uomSymbol;
    dto.schemeBuyQty = row.schemeBuyQty ?? null;
    dto.schemeFreeQty = row.schemeFreeQty ?? null;
    dto.scales = row.scales.map((scale) => PriceScaleViewDto.from(scale, row.currencyCode));
    dto.lowestUnitPrice = CurrencyAmountDto.from(range.lowest, row.currencyCode);
    dto.highestUnitPrice = CurrencyAmountDto.from(range.highest, row.currencyCode);
    dto.quantityUnitPrice =
      quantity === undefined ? null : CurrencyAmountDto.from(unitPriceAt(row, quantity), row.currencyCode);
    dto.lastOrder = lastOrder;
    return dto;
  }
}
