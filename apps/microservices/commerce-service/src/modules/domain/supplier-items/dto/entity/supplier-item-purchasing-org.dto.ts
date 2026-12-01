import type { SupplierItem, SupplierItemPurchasingOrg } from '@/db/schema';

export class SupplierItemPurchasingOrgDto {
  supplierItemId: string;
  leadTimeDays: number | null;
  minOrderQuantity: number | null;
  defaultLeadTimeDays: number;
  defaultMinOrderQuantity: number | null;

  // The supplier item's own lead time and minimum order in a purchasing org beside the organization defaults it falls
  // back to
  static from(item: SupplierItem, own: SupplierItemPurchasingOrg | undefined): SupplierItemPurchasingOrgDto {
    const dto = new SupplierItemPurchasingOrgDto();
    dto.supplierItemId = item.id;
    dto.leadTimeDays = own?.leadTimeDays ?? null;
    dto.minOrderQuantity = own?.minOrderQuantity ?? null;
    dto.defaultLeadTimeDays = item.defaultLeadTimeDays;
    dto.defaultMinOrderQuantity = item.minOrderQuantity ?? null;
    return dto;
  }
}
