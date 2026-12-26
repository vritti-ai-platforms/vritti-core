import { IsIn, IsOptional, IsUUID } from 'class-validator';
import { PAYMENT_METHOD_CODES } from '../../payment-methods';

export class UpdateSupplierLeEnrollmentDto {
  @IsUUID('7')
  supplierId: string;

  @IsOptional()
  @IsUUID('7')
  defaultPaymentTermId?: string;

  @IsOptional()
  @IsIn(PAYMENT_METHOD_CODES)
  preferredPaymentMethod?: string | null;

  @IsOptional()
  @IsUUID('7')
  preferredBankAccountId?: string | null;
}
