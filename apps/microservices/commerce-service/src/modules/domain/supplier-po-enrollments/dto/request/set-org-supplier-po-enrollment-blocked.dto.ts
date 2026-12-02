import { IsUUID } from 'class-validator';
import { SetSupplierPoEnrollmentBlockedDto } from './set-supplier-po-enrollment-blocked.dto';

export class SetOrgSupplierPoEnrollmentBlockedDto extends SetSupplierPoEnrollmentBlockedDto {
  @IsUUID('7')
  purchasingOrganizationId: string;
}
