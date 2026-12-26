import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type { VariantProperty } from '@/db/schema';

export interface CatalogListingRow {
  id: string;
  catalogId: string;
  offeringVariantId: string;
  code: string;
  offeringName: string;
  properties: VariantProperty[];
  inventoryItemMrpId: string | null;
  mrpAmount: bigint | null;
  mrpCurrencyCode: string | null;
  deliveringSiteId: string | null;
  isActive: boolean;
  isVariantActive: boolean;
  isOfferingActive: boolean;
}

export class CatalogListingDto {
  id: string;
  catalogId: string;
  offeringVariantId: string;
  code: string;
  offeringName: string;
  properties: VariantProperty[];
  inventoryItemMrpId: string | null;
  mrp: CurrencyAmountDto | null;
  deliveringSiteId: string | null;
  isActive: boolean;
  // False when the variant or its offering is switched off, so the listing cannot sell whatever its own switch says
  isSellable: boolean;

  static from(row: CatalogListingRow): CatalogListingDto {
    const dto = new CatalogListingDto();
    dto.id = row.id;
    dto.catalogId = row.catalogId;
    dto.offeringVariantId = row.offeringVariantId;
    dto.code = row.code;
    dto.offeringName = row.offeringName;
    dto.properties = row.properties;
    dto.inventoryItemMrpId = row.inventoryItemMrpId;
    dto.mrp = row.mrpCurrencyCode === null ? null : CurrencyAmountDto.from(row.mrpAmount, row.mrpCurrencyCode);
    dto.deliveringSiteId = row.deliveringSiteId;
    dto.isActive = row.isActive;
    dto.isSellable = row.isActive && row.isVariantActive && row.isOfferingActive;
    return dto;
  }
}
