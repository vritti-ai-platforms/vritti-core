import { IsUUID } from 'class-validator';
import { SetSupplierLeEnrollmentPaymentBlockedDto } from './set-supplier-le-enrollment-payment-blocked.dto';

export class SetOrgSupplierLeEnrollmentPaymentBlockedDto extends SetSupplierLeEnrollmentPaymentBlockedDto {
  @IsUUID('7')
  legalEntityId: string;
}
