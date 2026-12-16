import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsNumber, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { SUPPLIER_PAYMENT_METHODS, type SupplierPaymentMethod } from '../../constants/supplier-le-enrollment.constants';

export class UpdateSupplierLeEnrollmentDto {
  @ApiPropertyOptional({ description: "Payment term for the supplier's invoices that follow no purchase order" })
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

  @ApiPropertyOptional({
    description:
      'Markup on cost, in percent, that one of our sites supplying this legal entity from another sells its stock at; 0 for any other supplier',
    example: 5,
    minimum: 0,
    maximum: 999.99,
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Markup allows up to 2 decimal places' })
  @Min(0)
  @Max(999.99)
  transferMarkupPercent?: number;
}
