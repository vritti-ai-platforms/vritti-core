import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import { WorkspaceScopeValues } from '@/db/schema';
import type { PriceInForceRow } from '../../repositories/supplier-item-prices.repository';

export const SupplierPriceLevelValues = {
  SITE: WorkspaceScopeValues.SITE,
  LE: WorkspaceScopeValues.LE,
} as const;
export type SupplierPriceLevel = (typeof SupplierPriceLevelValues)[keyof typeof SupplierPriceLevelValues];

export class SupplierItemPriceInForceDto {
  unitPrice: CurrencyAmountDto;
  uomId: string;
  uomSymbol: string;
  level: SupplierPriceLevel;
  schemeBuyQty: number | null;
  schemeFreeQty: number | null;

  // Maps a price in force to the DTO, naming whether it is the site's own or the legal entity's
  static from(row: PriceInForceRow): SupplierItemPriceInForceDto {
    const dto = new SupplierItemPriceInForceDto();
    dto.unitPrice = CurrencyAmountDto.from(row.unitPrice, row.currencyCode);
    dto.uomId = row.uomId;
    dto.uomSymbol = row.uomSymbol;
    dto.level = row.siteId ? SupplierPriceLevelValues.SITE : SupplierPriceLevelValues.LE;
    dto.schemeBuyQty = row.schemeBuyQty ?? null;
    dto.schemeFreeQty = row.schemeFreeQty ?? null;
    return dto;
  }
}
