import type { Catalog } from '@/db/schema';

export class CatalogDto {
  id: string;
  salesOrganizationId: string;
  distributionChannelId: string;
  name: string;
  currencyCode: string;
  pricingSchemeId: string;
  pricingSchemeName: string;
  taxInclusive: boolean;
  isActive: boolean;
  listingCount: number;
  createdAt: string;
  updatedAt: string;

  static from(entity: Catalog, options: { pricingSchemeName: string; listingCount: number }): CatalogDto {
    const dto = new CatalogDto();
    dto.id = entity.id;
    dto.salesOrganizationId = entity.salesOrganizationId;
    dto.distributionChannelId = entity.distributionChannelId;
    dto.name = entity.name;
    dto.currencyCode = entity.currencyCode;
    dto.pricingSchemeId = entity.pricingSchemeId;
    dto.pricingSchemeName = options.pricingSchemeName;
    dto.taxInclusive = entity.taxInclusive;
    dto.isActive = entity.isActive;
    dto.listingCount = options.listingCount;
    dto.createdAt = entity.createdAt.toISOString();
    dto.updatedAt = entity.updatedAt.toISOString();
    return dto;
  }
}
