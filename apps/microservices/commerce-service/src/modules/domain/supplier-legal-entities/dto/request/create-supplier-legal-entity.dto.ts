import { IsBoolean, IsIn, IsOptional, IsUUID } from 'class-validator';
import { type SupplierPaymentMethod, SupplierPaymentMethodValues } from '@/db/schema';

export class CreateSupplierLegalEntityDto {
  @IsUUID('7')
  supplierId: string;

  @IsUUID('7')
  defaultPaymentTermId: string;

  @IsOptional()
  @IsIn(Object.values(SupplierPaymentMethodValues))
  defaultPaymentMethod?: SupplierPaymentMethod | null;

  @IsOptional()
  @IsUUID('7')
  partyBankAccountId?: string | null;

  @IsBoolean()
  paymentBlocked: boolean;

  @IsBoolean()
  postingBlocked: boolean;

  @IsBoolean()
  isActive: boolean;
}
