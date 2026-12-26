import type { Property, PropertyAllowedNumber, PropertyType, PropertyValue } from '@/db/schema';

export type PropertyValueSource = PropertyValue & { useCount: number };

export type PropertyAllowedNumberSource = Pick<PropertyAllowedNumber, 'id' | 'uomId'> & {
  numberValue: string;
  baseNumberValue: string;
  uomSymbol: string | null;
};

export type PropertySource = Property & {
  unitGroupName: string | null;
  valueCount: number;
  allowedNumberCount: number;
  categoryCount: number;
  offeringCount: number;
  valueUseCount: number;
};

export class PropertyValueDto {
  id: string;
  propertyId: string;
  code: string;
  value: string;
  sortOrder: number;
  canDelete: boolean;

  static from(entity: PropertyValueSource): PropertyValueDto {
    const dto = new PropertyValueDto();
    dto.id = entity.id;
    dto.propertyId = entity.propertyId;
    dto.code = entity.code;
    dto.value = entity.value;
    dto.sortOrder = entity.sortOrder;
    dto.canDelete = entity.useCount === 0;
    return dto;
  }
}

export class PropertyAllowedNumberDto {
  id: string;
  number: string;
  uomId: string | null;
  uomSymbol: string | null;

  static from(entity: PropertyAllowedNumberSource): PropertyAllowedNumberDto {
    const dto = new PropertyAllowedNumberDto();
    dto.id = entity.id;
    dto.number = entity.numberValue;
    dto.uomId = entity.uomId;
    dto.uomSymbol = entity.uomSymbol;
    return dto;
  }
}

export class PropertyDto {
  id: string;
  code: string;
  name: string;
  description: string | null;
  type: PropertyType;
  uomDimensionId: string | null;
  unitGroupName: string | null;
  decimalPlaces: number | null;
  isMultiValued: boolean;
  allowsOtherValues: boolean;
  trueLabel: string | null;
  falseLabel: string | null;
  isActive: boolean;
  valueCount: number;
  allowedNumberCount: number;
  categoryCount: number;
  offeringCount: number;
  canDelete: boolean;
  values?: PropertyValueDto[];
  allowedNumbers?: PropertyAllowedNumberDto[];
  createdAt: string;
  updatedAt: string;

  static from(
    entity: PropertySource,
    lists?: { values: PropertyValueSource[]; allowedNumbers: PropertyAllowedNumberSource[] },
  ): PropertyDto {
    const dto = new PropertyDto();
    dto.id = entity.id;
    dto.code = entity.code;
    dto.name = entity.name;
    dto.description = entity.description;
    dto.type = entity.type;
    dto.uomDimensionId = entity.uomDimensionId;
    dto.unitGroupName = entity.unitGroupName;
    dto.decimalPlaces = entity.decimalPlaces;
    dto.isMultiValued = entity.isMultiValued;
    dto.allowsOtherValues = entity.allowsOtherValues;
    dto.trueLabel = entity.trueLabel;
    dto.falseLabel = entity.falseLabel;
    dto.isActive = entity.isActive;
    dto.valueCount = entity.valueCount;
    dto.allowedNumberCount = entity.allowedNumberCount;
    dto.categoryCount = entity.categoryCount;
    dto.offeringCount = entity.offeringCount;
    dto.canDelete = entity.categoryCount === 0 && entity.offeringCount === 0 && entity.valueUseCount === 0;
    if (lists) {
      dto.values = lists.values.map(PropertyValueDto.from);
      dto.allowedNumbers = lists.allowedNumbers.map(PropertyAllowedNumberDto.from);
    }
    dto.createdAt = entity.createdAt.toISOString();
    dto.updatedAt = entity.updatedAt.toISOString();
    return dto;
  }
}
