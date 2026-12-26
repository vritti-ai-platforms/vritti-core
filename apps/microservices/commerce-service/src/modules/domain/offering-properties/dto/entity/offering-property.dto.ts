import { type HeldValueRow, heldValueCodeSegment, type PropertyType } from '@/db/schema';

export const OfferingPropertySourceValues = {
  CATEGORY: 'CATEGORY',
  OFFERING: 'OFFERING',
} as const;
export type OfferingPropertySource = (typeof OfferingPropertySourceValues)[keyof typeof OfferingPropertySourceValues];

export interface AppliedPropertyRow {
  propertyId: string;
  code: string;
  name: string;
  type: PropertyType;
  uomDimensionId: string | null;
  decimalPlaces: number | null;
  isMultiValued: boolean;
  allowsOtherValues: boolean;
  allowedNumberCount: number;
  trueLabel: string | null;
  falseLabel: string | null;
  isPropertyActive: boolean;
}

export type CategoryAppliedPropertyRow = AppliedPropertyRow & { categoryName: string };

export type LinkedPropertyRow = AppliedPropertyRow & { linkId: string; isVariant: boolean; sortOrder: number };

export interface OfferingPropertyValueRow extends HeldValueRow {
  id: string;
  propertyId: string;
  code: string | null;
  value: string;
  uomSymbol: string | null;
  allowedNumberId: string | null;
  variantCount: number;
}

export class OfferingPropertyValueDto {
  id: string;
  valueId: string | null;
  code: string | null;
  value: string;
  numberValue: string | null;
  uomId: string | null;
  uomSymbol: string | null;
  allowedNumberId: string | null;
  booleanValue: boolean | null;
  dateValue: string | null;
  variantCount: number;

  static from(row: OfferingPropertyValueRow): OfferingPropertyValueDto {
    const dto = new OfferingPropertyValueDto();
    dto.id = row.id;
    dto.valueId = row.valueId;
    dto.code = heldValueCodeSegment(row);
    dto.value = row.value;
    dto.numberValue = row.numberValue;
    dto.uomId = row.uomId;
    dto.uomSymbol = row.uomSymbol;
    dto.allowedNumberId = row.allowedNumberId;
    dto.booleanValue = row.booleanValue;
    dto.dateValue = row.dateValue;
    dto.variantCount = row.variantCount;
    return dto;
  }
}

export class OfferingPropertyDto {
  propertyId: string;
  code: string;
  name: string;
  type: PropertyType;
  uomDimensionId: string | null;
  decimalPlaces: number | null;
  isMultiValued: boolean;
  allowsOtherValues: boolean;
  allowedNumberCount: number;
  trueLabel: string | null;
  falseLabel: string | null;
  isPropertyActive: boolean;
  source: OfferingPropertySource;
  categoryName: string | null;
  isVariant: boolean;
  values: OfferingPropertyValueDto[];
  canRemove: boolean;

  static from(
    property: AppliedPropertyRow,
    source: { categoryName: string | null; isVariant: boolean },
    values: OfferingPropertyValueRow[],
  ): OfferingPropertyDto {
    const dto = new OfferingPropertyDto();
    dto.propertyId = property.propertyId;
    dto.code = property.code;
    dto.name = property.name;
    dto.type = property.type;
    dto.uomDimensionId = property.uomDimensionId;
    dto.decimalPlaces = property.decimalPlaces;
    dto.isMultiValued = property.isMultiValued;
    dto.allowsOtherValues = property.allowsOtherValues;
    dto.allowedNumberCount = property.allowedNumberCount;
    dto.trueLabel = property.trueLabel;
    dto.falseLabel = property.falseLabel;
    dto.isPropertyActive = property.isPropertyActive;
    dto.source =
      source.categoryName === null ? OfferingPropertySourceValues.OFFERING : OfferingPropertySourceValues.CATEGORY;
    dto.categoryName = source.categoryName;
    dto.isVariant = source.isVariant;
    dto.values = values.map(OfferingPropertyValueDto.from);
    dto.canRemove = source.categoryName === null && values.every((value) => value.variantCount === 0);
    return dto;
  }
}
