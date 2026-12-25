import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type { CatalogPriceRecord, PriceCalculation, PriceElementKind } from '@/db/schema';

export type CatalogPriceRecordRow = CatalogPriceRecord & {
  priceElementName: string;
  priceElementKind: PriceElementKind;
  priceElementCalculation: PriceCalculation;
  partyName: string | null;
  priceListName: string | null;
  variantCode: string | null;
  offeringName: string | null;
  categoryName: string | null;
};

export class CatalogPriceRecordDto {
  id: string;
  catalogId: string;
  priceElementId: string;
  priceElementName: string;
  priceElementKind: PriceElementKind;
  priceElementCalculation: PriceCalculation;
  partyId: string | null;
  partyName: string | null;
  siteId: string | null;
  priceListId: string | null;
  priceListName: string | null;
  offeringVariantId: string | null;
  variantCode: string | null;
  offeringName: string | null;
  categoryId: string | null;
  categoryName: string | null;
  amount: CurrencyAmountDto | null;
  percent: number | null;
  validFrom: string;
  validTo: string | null;

  static from(row: CatalogPriceRecordRow): CatalogPriceRecordDto {
    const dto = new CatalogPriceRecordDto();
    dto.id = row.id;
    dto.catalogId = row.catalogId;
    dto.priceElementId = row.priceElementId;
    dto.priceElementName = row.priceElementName;
    dto.priceElementKind = row.priceElementKind;
    dto.priceElementCalculation = row.priceElementCalculation;
    dto.partyId = row.partyId;
    dto.partyName = row.partyName;
    dto.siteId = row.siteId;
    dto.priceListId = row.priceListId;
    dto.priceListName = row.priceListName;
    dto.offeringVariantId = row.offeringVariantId;
    dto.variantCode = row.variantCode;
    dto.offeringName = row.offeringName;
    dto.categoryId = row.categoryId;
    dto.categoryName = row.categoryName;
    dto.amount = row.currencyCode === null ? null : CurrencyAmountDto.from(row.amount, row.currencyCode);
    dto.percent = row.percent;
    dto.validFrom = row.validFrom;
    dto.validTo = row.validTo;
    return dto;
  }
}
