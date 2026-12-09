import type { SupplierItem, SupplierItemPurchasingOrg } from '@/db/schema';

export class SupplierItemPurchasingOrgDto {
  supplierItemId: string;
  // The site the values are for; null for every site of the purchasing org
  siteId: string | null;
  leadTimeDays: number | null;
  minOrderQuantity: number | null;
  // What applies where the row sets nothing: the purchasing org's value for every site at a site, else the organization
  // default
  defaultLeadTimeDays: number;
  defaultMinOrderQuantity: number | null;

  // The supplier item's own lead time and minimum order in a purchasing org, for every site or one site, beside what it
  // falls back to
  static from(
    item: SupplierItem,
    siteId: string | null,
    own: SupplierItemPurchasingOrg | undefined,
    everySite: SupplierItemPurchasingOrg | undefined,
  ): SupplierItemPurchasingOrgDto {
    const dto = new SupplierItemPurchasingOrgDto();
    dto.supplierItemId = item.id;
    dto.siteId = siteId;
    dto.leadTimeDays = own?.leadTimeDays ?? null;
    dto.minOrderQuantity = own?.minOrderQuantity ?? null;
    dto.defaultLeadTimeDays = everySite?.leadTimeDays ?? item.defaultLeadTimeDays;
    dto.defaultMinOrderQuantity = everySite?.minOrderQuantity ?? item.minOrderQuantity ?? null;
    return dto;
  }
}
