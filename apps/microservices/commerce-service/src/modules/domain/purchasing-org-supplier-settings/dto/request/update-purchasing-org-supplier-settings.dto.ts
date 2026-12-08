import { IsBoolean, IsOptional, IsUUID } from 'class-validator';

export class UpdatePurchasingOrgSupplierSettingsDto {
  @IsUUID('7')
  purchasingOrganizationId: string;

  @IsOptional()
  @IsBoolean()
  quotationsAddSupplierItems?: boolean;

  @IsOptional()
  @IsBoolean()
  purchaseOrdersAddSupplierItems?: boolean;

  @IsOptional()
  @IsBoolean()
  quotationsAddMrps?: boolean;

  @IsOptional()
  @IsBoolean()
  purchaseOrdersAddMrps?: boolean;
}
