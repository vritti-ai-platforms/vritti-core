import { IsUUID } from 'class-validator';
import { UpdateSupplierPoEnrollmentDto } from './update-supplier-po-enrollment.dto';

export class UpdateOrgSupplierPoEnrollmentDto extends UpdateSupplierPoEnrollmentDto {
  @IsUUID('7')
  purchasingOrganizationId: string;
}
