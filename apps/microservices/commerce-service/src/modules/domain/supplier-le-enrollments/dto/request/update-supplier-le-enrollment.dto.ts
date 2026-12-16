import { IsIn, IsNumber, IsOptional, IsUUID, Max, Min } from 'class-validator';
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

  // The markup on cost an internal supplier's transfers to this legal entity carry, in percent
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Markup allows up to 2 decimal places' })
  @Min(0)
  @Max(999.99)
  transferMarkupPercent?: number;
}
