import { SupplyingSiteResponseDto } from '@commerce/suppliers/dto/response/supplying-site-response.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SUPPLIER_PAYMENT_METHODS, type SupplierPaymentMethod } from '../../constants/supplier-le-enrollment.constants';

export class SupplierPoEnrollmentRefResponseDto {
  @ApiProperty({ description: 'Purchasing organization ID' })
  id: string;

  @ApiProperty({ description: 'Purchasing organization name' })
  name: string;
}

export class SupplierLeEnrollmentResponseDto {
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

  @ApiProperty({
    description: 'The site an internal supplier is (one of ours, supplying by stock transfer); null for an outside one',
    nullable: true,
  })
  supplyingSiteId: string | null;

  @ApiProperty({
    type: () => SupplyingSiteResponseDto,
    description: 'The site an internal supplier is, named; null for an outside supplier',
    nullable: true,
  })
  supplyingSite: SupplyingSiteResponseDto | null;

  @ApiProperty({ description: 'Type of the party (COMPANY or PERSON)' })
  partyType: string;

  @ApiProperty({ description: 'Legal entity the record belongs to' })
  legalEntityId: string;

  @ApiProperty({ description: "Payment term for the supplier's invoices that follow no purchase order" })
  defaultPaymentTermId: string;

  @ApiProperty({ description: 'Name of that payment term' })
  defaultPaymentTermName: string;

  @ApiPropertyOptional({
    description:
      "How the legal entity pays into the preferred bank account: a scheme of the account's country and currency; optional, and only with the account",
    enum: SUPPLIER_PAYMENT_METHODS,
    nullable: true,
  })
  preferredPaymentMethod: SupplierPaymentMethod | null;

  @ApiPropertyOptional({ description: "The supplier's bank account the legal entity pays into", nullable: true })
  preferredBankAccountId: string | null;

  @ApiPropertyOptional({ description: 'Account name of that bank account', nullable: true })
  bankAccountName: string | null;

  @ApiPropertyOptional({ description: 'Bank of that account', nullable: true })
  bankName: string | null;

  @ApiProperty({
    description: 'Whether payments to the supplier are held here: by the legal entity or by the central posting block',
  })
  paymentBlocked: boolean;

  @ApiProperty({
    description: "Whether posting the supplier's invoices is blocked here: by the legal entity or organization-wide",
  })
  postingBlocked: boolean;

  @ApiProperty({
    description: 'Whether the supplier is active here: active organization-wide and in the legal entity',
  })
  isActive: boolean;

  @ApiProperty({
    description:
      'Markup on cost, in percent, the supplier sells at when it is one of our sites of another legal entity',
    example: 5,
  })
  transferMarkupPercent: number;

  @ApiProperty({ description: 'Whether the supplier is active in the organization' })
  supplierIsActive: boolean;

  @ApiProperty({ description: 'Whether buying from the supplier is blocked centrally' })
  supplierPurchasingBlocked: boolean;

  @ApiProperty({ description: 'Whether posting for the supplier is blocked centrally' })
  supplierPostingBlocked: boolean;

  @ApiProperty({
    type: [SupplierPoEnrollmentRefResponseDto],
    description: 'The purchasing organizations serving the legal entity that the supplier is enrolled in',
  })
  purchasingOrganizations: SupplierPoEnrollmentRefResponseDto[];

  @ApiProperty({ description: 'ISO timestamp of creation' })
  createdAt: string;

  @ApiProperty({ description: 'ISO timestamp of last update' })
  updatedAt: string;
}
