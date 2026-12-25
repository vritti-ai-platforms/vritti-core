import type { Property, PropertyType, PropertyValue } from '@/db/schema';

export type PropertyValueSource = PropertyValue & { uomSymbol: string | null; useCount: number };

export type PropertySource = Property & {
  unitGroupName: string | null;
  valueCount: number;
  categoryCount: number;
  offeringCount: number;
  valueUseCount: number;
};

export class PropertyValueDto {
  id: string;
  propertyId: string;
  code: string;
  value: string;
  numberValue: string | null;
  uomId: string | null;
  uomSymbol: string | null;
  booleanValue: boolean | null;
  dateValue: string | null;
  sortOrder: number;
  canDelete: boolean;

  static from(entity: PropertyValueSource): PropertyValueDto {
    const dto = new PropertyValueDto();
    dto.id = entity.id;
    dto.propertyId = entity.propertyId;
    dto.code = entity.code;
    dto.value = entity.value;
    dto.numberValue = entity.numberValue;
    dto.uomId = entity.uomId;
    dto.uomSymbol = entity.uomSymbol;
    dto.booleanValue = entity.booleanValue;
    dto.dateValue = entity.dateValue;
    dto.sortOrder = entity.sortOrder;
    dto.canDelete = entity.useCount === 0;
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
  isActive: boolean;
  valueCount: number;
  categoryCount: number;
  offeringCount: number;
  canDelete: boolean;
  values?: PropertyValueDto[];
  createdAt: string;
  updatedAt: string;

  static from(entity: PropertySource, values?: PropertyValueSource[]): PropertyDto {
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
    dto.isActive = entity.isActive;
    dto.valueCount = entity.valueCount;
    dto.categoryCount = entity.categoryCount;
    dto.offeringCount = entity.offeringCount;
    dto.canDelete = entity.categoryCount === 0 && entity.offeringCount === 0 && entity.valueUseCount === 0;
    if (values) dto.values = values.map(PropertyValueDto.from);
    dto.createdAt = entity.createdAt.toISOString();
    dto.updatedAt = entity.updatedAt.toISOString();
    return dto;
  }
}
