import { IsUUID } from 'class-validator';
import { SetSupplierPoEnrollmentActiveDto } from './set-supplier-po-enrollment-active.dto';

export class SetOrgSupplierPoEnrollmentActiveDto extends SetSupplierPoEnrollmentActiveDto {
  @IsUUID('7')
  purchasingOrganizationId: string;
}
