import { IsBoolean, IsIn, IsOptional, IsUUID } from 'class-validator';
import { PAYMENT_METHOD_CODES } from '../../payment-methods';

export class CreateSupplierLeEnrollmentDto {
  @IsUUID('7')
  supplierId: string;

  // Required, except left out for one of our own sites
  @IsOptional()
  @IsUUID('7')
  defaultPaymentTermId?: string;

  @IsOptional()
  @IsIn(PAYMENT_METHOD_CODES)
  preferredPaymentMethod?: string | null;

  @IsOptional()
  @IsUUID('7')
  preferredBankAccountId?: string | null;

  @IsBoolean()
  paymentBlocked: boolean;

  @IsBoolean()
  postingBlocked: boolean;

  @IsBoolean()
  isActive: boolean;
}
