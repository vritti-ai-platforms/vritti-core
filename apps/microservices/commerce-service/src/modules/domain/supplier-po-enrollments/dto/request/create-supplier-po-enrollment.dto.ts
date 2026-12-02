import { IsBoolean, IsOptional, IsUUID } from 'class-validator';
import { SupplierPoEnrollmentFieldsDto } from './supplier-po-enrollment-fields.dto';

export class CreateSupplierPoEnrollmentDto extends SupplierPoEnrollmentFieldsDto {
  @IsUUID('7')
  supplierId: string;

  @IsOptional()
  @IsBoolean()
  purchasingBlocked?: boolean;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
