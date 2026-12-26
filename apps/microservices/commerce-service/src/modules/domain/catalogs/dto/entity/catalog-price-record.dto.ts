import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type {
  CatalogPriceRecord,
  CatalogPriceRecordScale,
  PriceCalculation,
  PriceElementKind,
  PriceKeyField,
  PriceScaleBasis,
  PriceScaleType,
} from '@/db/schema';

export type CatalogPriceRecordRow = CatalogPriceRecord & {
  priceElementName: string;
  priceElementKind: PriceElementKind;
  priceElementCalculation: PriceCalculation;
  priceElementScaleBasis: PriceScaleBasis;
  priceElementScaleType: PriceScaleType | null;
  partyName: string | null;
  priceListName: string | null;
  variantCode: string | null;
  offeringName: string | null;
  categoryName: string | null;
  taxClassName: string | null;
  uomSymbol: string | null;
  scaleUomSymbol: string | null;
};

export type CatalogPriceRecordScaleRow = Pick<
  CatalogPriceRecordScale,
  'priceRecordId' | 'scaleQuantity' | 'scaleValue' | 'amount' | 'percent'
>;

export class CatalogPriceRecordScaleDto {
  // Where the scale starts or ends: a quantity of the record's scale unit, or a value
  scaleQuantity: number | null;
  scaleValue: CurrencyAmountDto | null;
  amount: CurrencyAmountDto | null;
  percent: number | null;

  static from(
    row: CatalogPriceRecordScaleRow,
    currencyCode: string | null,
    scaleCurrencyCode: string | null,
  ): CatalogPriceRecordScaleDto {
    const dto = new CatalogPriceRecordScaleDto();
    dto.scaleQuantity = row.scaleQuantity === null ? null : Number(row.scaleQuantity);
    dto.scaleValue =
      row.scaleValue === null || scaleCurrencyCode === null
        ? null
        : CurrencyAmountDto.from(row.scaleValue, scaleCurrencyCode);
    dto.amount = currencyCode === null ? null : CurrencyAmountDto.from(row.amount, currencyCode);
    dto.percent = row.percent;
    return dto;
  }
}

export class CatalogPriceRecordDto {
  id: string;
  catalogId: string;
  priceElementId: string;
  priceElementName: string;
  priceElementKind: PriceElementKind;
  priceElementCalculation: PriceCalculation;
  priceElementScaleBasis: PriceScaleBasis;
  // How scales are read for this element; null when each record says so itself, in `scaleType`
  priceElementScaleType: PriceScaleType | null;
  // The fields the record is keyed by, in the fields' own order
  keyFields: PriceKeyField[];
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
  taxClassId: string | null;
  taxClassName: string | null;
  departureCountryCode: string | null;
  departureRegion: string | null;
  destinationCountryCode: string | null;
  destinationRegion: string | null;
  amount: CurrencyAmountDto | null;
  percent: number | null;
  // An amount is for `perQuantity` of the unit; a percent names no unit
  perQuantity: number;
  uomId: string | null;
  uomSymbol: string | null;
  // The unit the scales' quantities are in
  scaleUomId: string | null;
  scaleUomSymbol: string | null;
  scaleType: PriceScaleType | null;
  // By quantity, smallest first; the record's own value applies outside them
  scales: CatalogPriceRecordScaleDto[];
  validFrom: string;
  validTo: string | null;

  // A scale's place among the others: its quantity, or its value
  private static levelOf(scale: CatalogPriceRecordScaleDto): number {
    if (scale.scaleQuantity !== null) return scale.scaleQuantity;
    return scale.scaleValue === null ? 0 : Number(scale.scaleValue.value);
  }

  static from(
    row: CatalogPriceRecordRow,
    scales: CatalogPriceRecordScaleRow[],
    catalogCurrencyCode: string,
  ): CatalogPriceRecordDto {
    const dto = new CatalogPriceRecordDto();
    dto.id = row.id;
    dto.catalogId = row.catalogId;
    dto.priceElementId = row.priceElementId;
    dto.priceElementName = row.priceElementName;
    dto.priceElementKind = row.priceElementKind;
    dto.priceElementCalculation = row.priceElementCalculation;
    dto.priceElementScaleBasis = row.priceElementScaleBasis;
    dto.priceElementScaleType = row.priceElementScaleType;
    dto.keyFields = row.keyFields;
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
    dto.taxClassId = row.taxClassId;
    dto.taxClassName = row.taxClassName;
    dto.departureCountryCode = row.departureCountryCode;
    dto.departureRegion = row.departureRegion;
    dto.destinationCountryCode = row.destinationCountryCode;
    dto.destinationRegion = row.destinationRegion;
    dto.amount = row.currencyCode === null ? null : CurrencyAmountDto.from(row.amount, row.currencyCode);
    dto.percent = row.percent;
    dto.perQuantity = Number(row.perQuantity);
    dto.uomId = row.uomId;
    dto.uomSymbol = row.uomSymbol;
    dto.scaleUomId = row.scaleUomId;
    dto.scaleUomSymbol = row.scaleUomSymbol;
    dto.scaleType = row.scaleType;
    dto.scales = scales
      .filter((scale) => scale.priceRecordId === row.id)
      .map((scale) => CatalogPriceRecordScaleDto.from(scale, row.currencyCode, catalogCurrencyCode))
      .sort((a, b) => CatalogPriceRecordDto.levelOf(a) - CatalogPriceRecordDto.levelOf(b));
    dto.validFrom = row.validFrom;
    dto.validTo = row.validTo;
    return dto;
  }
}
