import { IsUUID } from 'class-validator';
import { SetSupplierLeEnrollmentPostingBlockedDto } from './set-supplier-le-enrollment-posting-blocked.dto';

export class SetOrgSupplierLeEnrollmentPostingBlockedDto extends SetSupplierLeEnrollmentPostingBlockedDto {
  @IsUUID('7')
  legalEntityId: string;
}
