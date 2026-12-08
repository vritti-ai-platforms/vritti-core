import type { PurchasingOrgSupplierSettings } from '@/db/schema';

export class PurchasingOrgSupplierSettingsDto {
  purchasingOrganizationId: string;
  quotationsAddSupplierItems: boolean;
  purchaseOrdersAddSupplierItems: boolean;
  quotationsAddMrps: boolean;
  purchaseOrdersAddMrps: boolean;

  // Shapes a purchasing org's supplier rules, the defaults where the organization has set none
  static from(
    purchasingOrganizationId: string,
    row: PurchasingOrgSupplierSettings | undefined,
  ): PurchasingOrgSupplierSettingsDto {
    const dto = new PurchasingOrgSupplierSettingsDto();
    dto.purchasingOrganizationId = purchasingOrganizationId;
    dto.quotationsAddSupplierItems = row?.quotationsAddSupplierItems ?? true;
    dto.purchaseOrdersAddSupplierItems = row?.purchaseOrdersAddSupplierItems ?? true;
    dto.quotationsAddMrps = row?.quotationsAddMrps ?? true;
    dto.purchaseOrdersAddMrps = row?.purchaseOrdersAddMrps ?? true;
    return dto;
  }
}
