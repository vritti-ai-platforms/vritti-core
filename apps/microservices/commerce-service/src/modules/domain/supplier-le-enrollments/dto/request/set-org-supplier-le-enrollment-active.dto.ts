import { IsUUID } from 'class-validator';
import { SetSupplierLeEnrollmentActiveDto } from './set-supplier-le-enrollment-active.dto';

export class SetOrgSupplierLeEnrollmentActiveDto extends SetSupplierLeEnrollmentActiveDto {
  @IsUUID('7')
  legalEntityId: string;
}
