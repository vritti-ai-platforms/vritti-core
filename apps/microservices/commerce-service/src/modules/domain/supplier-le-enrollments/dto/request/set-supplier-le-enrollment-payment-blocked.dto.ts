import { IsBoolean, IsUUID } from 'class-validator';

export class SetSupplierLeEnrollmentPaymentBlockedDto {
  @IsUUID('7')
  supplierId: string;

  @IsBoolean()
  paymentBlocked: boolean;
}
