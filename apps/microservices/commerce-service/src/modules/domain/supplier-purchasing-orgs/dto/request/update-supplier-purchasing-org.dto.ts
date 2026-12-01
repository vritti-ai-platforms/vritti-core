import { IsUUID } from 'class-validator';
import { SupplierPurchasingOrgFieldsDto } from './supplier-purchasing-org-fields.dto';

export class UpdateSupplierPurchasingOrgDto extends SupplierPurchasingOrgFieldsDto {
  @IsUUID('7')
  supplierId: string;
}
