import { IsUUID } from 'class-validator';
import { SupplierBillingLineFieldsDto } from './supplier-billing-line-fields.dto';

export class AddSupplierBillingLineDto extends SupplierBillingLineFieldsDto {
  @IsUUID('7')
  supplierBillingId: string;
}
