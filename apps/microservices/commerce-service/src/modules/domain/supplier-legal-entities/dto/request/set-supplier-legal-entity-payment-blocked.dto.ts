import { IsBoolean, IsUUID } from 'class-validator';

export class SetSupplierLegalEntityPaymentBlockedDto {
  @IsUUID('7')
  supplierId: string;

  @IsBoolean()
  paymentBlocked: boolean;
}
