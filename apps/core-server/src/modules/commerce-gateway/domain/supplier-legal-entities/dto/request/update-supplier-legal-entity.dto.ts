import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsUUID } from 'class-validator';
import { SUPPLIER_PAYMENT_METHODS, type SupplierPaymentMethod } from '../../constants/supplier-legal-entity.constants';

export class UpdateSupplierLegalEntityDto {
  @ApiPropertyOptional({ description: "Payment term for the supplier's invoices that follow no purchase order" })
  @IsOptional()
  @IsUUID('7')
  defaultPaymentTermId?: string;

  @ApiPropertyOptional({
    description: 'How the legal entity pays the supplier',
    enum: SUPPLIER_PAYMENT_METHODS,
    nullable: true,
  })
  @IsOptional()
  @IsIn(SUPPLIER_PAYMENT_METHODS)
  defaultPaymentMethod?: SupplierPaymentMethod | null;

  @ApiPropertyOptional({
    description: "The supplier's bank account payments go to unless a site names another",
    nullable: true,
  })
  @IsOptional()
  @IsUUID('7')
  partyBankAccountId?: string | null;
}
