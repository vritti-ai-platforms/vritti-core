import { IsUUID } from 'class-validator';
import { CreateSupplierPoEnrollmentDto } from './create-supplier-po-enrollment.dto';

export class CreateOrgSupplierPoEnrollmentDto extends CreateSupplierPoEnrollmentDto {
  @IsUUID('7')
  purchasingOrganizationId: string;
}
