import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsUUID } from 'class-validator';
import { SUPPLIER_PAYMENT_METHODS, type SupplierPaymentMethod } from '../../constants/supplier-le-enrollment.constants';

export class UpdateSupplierLeEnrollmentDto {
  @ApiPropertyOptional({
    description:
      "Payment term for the supplier's invoices that follow no purchase order; left out for one of our own sites",
  })
  @IsOptional()
  @IsUUID('7')
  defaultPaymentTermId?: string;

  @ApiPropertyOptional({
    description:
      "How the legal entity pays into the preferred bank account: a scheme of the account's country and currency; optional, and only with the account",
    enum: SUPPLIER_PAYMENT_METHODS,
    nullable: true,
  })
  @IsOptional()
  @IsIn(SUPPLIER_PAYMENT_METHODS)
  preferredPaymentMethod?: SupplierPaymentMethod | null;

  @ApiPropertyOptional({
    description: "The supplier's bank account the legal entity pays into unless a site names another",
    nullable: true,
  })
  @IsOptional()
  @IsUUID('7')
  preferredBankAccountId?: string | null;
}
