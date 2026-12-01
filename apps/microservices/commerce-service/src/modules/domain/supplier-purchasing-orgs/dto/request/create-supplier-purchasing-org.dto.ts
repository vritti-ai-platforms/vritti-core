import { IsBoolean, IsOptional, IsUUID } from 'class-validator';
import { SupplierPurchasingOrgFieldsDto } from './supplier-purchasing-org-fields.dto';

export class CreateSupplierPurchasingOrgDto extends SupplierPurchasingOrgFieldsDto {
  @IsUUID('7')
  supplierId: string;

  @IsOptional()
  @IsBoolean()
  purchasingBlocked?: boolean;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
