import { IsUUID } from 'class-validator';
import { SupplierPoEnrollmentFieldsDto } from './supplier-po-enrollment-fields.dto';

export class UpdateSupplierPoEnrollmentDto extends SupplierPoEnrollmentFieldsDto {
  @IsUUID('7')
  supplierId: string;
}
