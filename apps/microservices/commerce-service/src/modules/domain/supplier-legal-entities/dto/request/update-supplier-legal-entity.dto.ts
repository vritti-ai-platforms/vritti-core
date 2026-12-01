import { IsIn, IsOptional, IsUUID } from 'class-validator';
import { type SupplierPaymentMethod, SupplierPaymentMethodValues } from '@/db/schema';

export class UpdateSupplierLegalEntityDto {
  @IsUUID('7')
  supplierId: string;

  @IsOptional()
  @IsUUID('7')
  defaultPaymentTermId?: string;

  @IsOptional()
  @IsIn(Object.values(SupplierPaymentMethodValues))
  defaultPaymentMethod?: SupplierPaymentMethod | null;

  @IsOptional()
  @IsUUID('7')
  partyBankAccountId?: string | null;
}
