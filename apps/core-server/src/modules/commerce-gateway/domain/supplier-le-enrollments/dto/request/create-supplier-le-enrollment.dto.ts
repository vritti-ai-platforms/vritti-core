import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsOptional, IsUUID } from 'class-validator';
import { SUPPLIER_PAYMENT_METHODS, type SupplierPaymentMethod } from '../../constants/supplier-le-enrollment.constants';

export class CreateSupplierLeEnrollmentDto {
  @ApiProperty({ description: 'Supplier of the organization to extend to this legal entity' })
  @IsUUID('7')
  supplierId: string;

  @ApiPropertyOptional({
    description:
      "Payment term for the supplier's invoices that follow no purchase order; required, except left out for one of our own sites, whose invoices are never entered",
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
