import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsOptional, IsUUID } from 'class-validator';
import { SUPPLIER_PAYMENT_METHODS, type SupplierPaymentMethod } from '../../constants/supplier-legal-entity.constants';

export class CreateSupplierLegalEntityDto {
  @ApiProperty({ description: 'Supplier of the organization to extend to this legal entity' })
  @IsUUID('7')
  supplierId: string;

  @ApiProperty({ description: "Payment term for the supplier's invoices that follow no purchase order" })
  @IsUUID('7')
  defaultPaymentTermId: string;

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

  @ApiProperty({ description: 'Hold payments to the supplier from this legal entity', example: false })
  @IsBoolean()
  paymentBlocked: boolean;

  @ApiProperty({
    description: "Stop posting the supplier's invoices and payments in this legal entity",
    example: false,
  })
  @IsBoolean()
  postingBlocked: boolean;

  @ApiProperty({ description: 'Whether the supplier is active in this legal entity', example: true })
  @IsBoolean()
  isActive: boolean;
}
