import type { FulfilmentType, Offering } from '@/db/schema';

export class OfferingDto {
  id: string;
  code: string;
  name: string;
  description: string | null;
  categoryId: string | null;
  fulfilmentType: FulfilmentType;
  taxClassId: string;
  isActive: boolean;
  variantOptionCount: number;
  variantCount: number;
  variantsFollowingTaxClassCount: number;
  // Variants with no bill of materials — they cannot be activated until one is added
  variantsMissingBomCount: number;
  canMarkActive: boolean;
  canDelete: boolean;
  createdAt: string;
  updatedAt: string;

  // A table row carries no tax-class or bill-of-materials counts: both are correlated subqueries the list read does not
  // run, so the row does not claim a number it never measured
  static fromTableRow(
    entity: Offering,
    options: { variantOptionCount: number; variantCount: number; canDelete: boolean },
  ): OfferingTableRowDto {
    const { variantOptionCount, variantCount, canDelete } = options;
    return {
      id: entity.id,
      code: entity.code,
      name: entity.name,
      description: entity.description ?? null,
      categoryId: entity.categoryId ?? null,
      fulfilmentType: entity.fulfilmentType,
      taxClassId: entity.taxClassId,
      isActive: entity.isActive,
      variantOptionCount,
      variantCount,
      canMarkActive: entity.isActive || variantCount > 0,
      canDelete,
      createdAt: entity.createdAt.toISOString(),
      updatedAt: entity.updatedAt.toISOString(),
    };
  }

  // Every count is the caller's to supply.
  static from(
    entity: Offering,
    options: {
      variantOptionCount: number;
      variantCount: number;
      variantsFollowingTaxClassCount: number;
      variantsMissingBomCount: number;
      canDelete: boolean;
    },
  ): OfferingDto {
    return {
      ...OfferingDto.fromTableRow(entity, options),
      variantsFollowingTaxClassCount: options.variantsFollowingTaxClassCount,
      variantsMissingBomCount: options.variantsMissingBomCount,
    };
  }
}

export type OfferingTableRowDto = Omit<OfferingDto, 'variantsFollowingTaxClassCount' | 'variantsMissingBomCount'>;
