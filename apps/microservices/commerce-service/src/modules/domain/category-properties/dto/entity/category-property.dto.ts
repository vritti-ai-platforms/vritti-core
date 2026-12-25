import type { PropertyType } from '@/db/schema';

export interface CategoryPropertySource {
  id: string;
  categoryId: string;
  categoryName: string;
  propertyId: string;
  propertyCode: string;
  propertyName: string;
  propertyType: PropertyType;
  isPropertyActive: boolean;
  sortOrder: number;
}

export class CategoryPropertyDto {
  id: string;
  categoryId: string;
  categoryName: string;
  propertyId: string;
  propertyCode: string;
  propertyName: string;
  propertyType: PropertyType;
  isPropertyActive: boolean;
  isInherited: boolean;

  static from(entity: CategoryPropertySource, categoryId: string): CategoryPropertyDto {
    const dto = new CategoryPropertyDto();
    dto.id = entity.id;
    dto.categoryId = entity.categoryId;
    dto.categoryName = entity.categoryName;
    dto.propertyId = entity.propertyId;
    dto.propertyCode = entity.propertyCode;
    dto.propertyName = entity.propertyName;
    dto.propertyType = entity.propertyType;
    dto.isPropertyActive = entity.isPropertyActive;
    dto.isInherited = entity.categoryId !== categoryId;
    return dto;
  }
}
