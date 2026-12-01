import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SUPPLIER_PAYMENT_METHODS, type SupplierPaymentMethod } from '../../constants/supplier-legal-entity.constants';

export class SupplierPurchasingOrgRefResponseDto {
  @ApiProperty({ description: 'Purchasing organization ID' })
  id: string;

  @ApiProperty({ description: 'Purchasing organization name' })
  name: string;
}

export class SupplierLegalEntityResponseDto {
  @ApiProperty({ description: "The supplier's legal-entity record" })
  id: string;

  @ApiProperty({ description: 'Supplier ID' })
  supplierId: string;

  @ApiProperty({ description: 'Supplier code', example: 'sup-001' })
  supplierCode: string;

  @ApiProperty({ description: 'The party the supplier represents' })
  partyId: string;

  @ApiProperty({ description: 'Display name of the party', example: 'Acme Foods Pvt Ltd' })
  partyName: string;

  @ApiProperty({ description: 'Type of the party (COMPANY or PERSON)' })
  partyType: string;

  @ApiProperty({ description: 'Legal entity the record belongs to' })
  legalEntityId: string;

  @ApiProperty({ description: "Payment term for the supplier's invoices that follow no purchase order" })
  defaultPaymentTermId: string;

  @ApiProperty({ description: 'Name of that payment term' })
  defaultPaymentTermName: string;

  @ApiPropertyOptional({
    description: 'How the legal entity pays the supplier',
    enum: SUPPLIER_PAYMENT_METHODS,
    nullable: true,
  })
  defaultPaymentMethod: SupplierPaymentMethod | null;

  @ApiPropertyOptional({ description: "The supplier's default pay-to bank account", nullable: true })
  partyBankAccountId: string | null;

  @ApiPropertyOptional({ description: 'Account name of that bank account', nullable: true })
  bankAccountName: string | null;

  @ApiPropertyOptional({ description: 'Bank of that account', nullable: true })
  bankName: string | null;

  @ApiProperty({ description: 'Whether payments to the supplier are held in this legal entity' })
  paymentBlocked: boolean;

  @ApiProperty({ description: "Whether posting the supplier's invoices is blocked in this legal entity" })
  postingBlocked: boolean;

  @ApiProperty({ description: 'Whether the supplier is active in this legal entity' })
  isActive: boolean;

  @ApiProperty({ description: 'Whether the supplier is active in the organization' })
  supplierIsActive: boolean;

  @ApiProperty({ description: 'Whether buying from the supplier is blocked centrally' })
  supplierPurchasingBlocked: boolean;

  @ApiProperty({ description: 'Whether posting for the supplier is blocked centrally' })
  supplierPostingBlocked: boolean;

  @ApiProperty({
    type: [SupplierPurchasingOrgRefResponseDto],
    description: 'The purchasing organizations serving the legal entity that the supplier is extended to',
  })
  purchasingOrganizations: SupplierPurchasingOrgRefResponseDto[];

  @ApiProperty({ description: 'ISO timestamp of creation' })
  createdAt: string;

  @ApiProperty({ description: 'ISO timestamp of last update' })
  updatedAt: string;
}
