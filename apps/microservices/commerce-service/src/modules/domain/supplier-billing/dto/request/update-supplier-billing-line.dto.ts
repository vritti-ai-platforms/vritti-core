import { IsUUID } from 'class-validator';
import { SupplierBillingLineFieldsDto } from './supplier-billing-line-fields.dto';

export class UpdateSupplierBillingLineDto extends SupplierBillingLineFieldsDto {
  @IsUUID('7')
  id: string;

  @IsUUID('7')
  supplierBillingId: string;
}
