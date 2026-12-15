import { PURCHASE_TYPES, type PurchaseType } from '@commerce/purchases/constants/purchase.constants';
import { SupplyingSiteResponseDto } from '@commerce/suppliers/dto/response/supplying-site-response.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';

export class SupplierPoEnrollmentResponseDto {
  @ApiProperty({ description: 'Purchasing organization record ID' })
  id: string;

  @ApiProperty({ description: 'Supplier ID' })
  supplierId: string;

  @ApiProperty({ description: 'Purchasing organization ID' })
  purchasingOrganizationId: string;

  @ApiPropertyOptional({
    description: 'Purchasing organization name, where the reader is not the purchasing organization',
  })
  purchasingOrganizationName?: string;

  @ApiProperty({ description: 'Unique supplier code', example: 'sup-001' })
  supplierCode: string;

  @ApiProperty({ description: 'The party this supplier represents' })
  partyId: string;

  @ApiProperty({ description: 'Display name of the supplier party', example: 'Medico Distributors' })
  partyName: string;

  @ApiProperty({ description: 'Type of the supplier party' })
  partyType: string;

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

  @ApiProperty({ description: 'Whether the supplier is active organization-wide' })
  isSupplierActive: boolean;

  @ApiProperty({ description: 'Whether buying from the supplier is blocked organization-wide' })
  supplierPurchasingBlocked: boolean;

  @ApiProperty({ description: 'Order currency (ISO 4217)', example: 'INR' })
  currencyCode: string;

  @ApiProperty({ type: [String], description: 'Every order currency (ISO 4217)', example: ['INR'] })
  currencyCodes: string[];

  @ApiProperty({
    description: 'Payment term POs carry; null for an internal supplier (stock transfer)',
    nullable: true,
  })
  paymentTermId: string | null;

  @ApiProperty({ description: 'Name of that payment term; null when there is none', nullable: true })
  paymentTermName: string | null;

  @ApiProperty({ description: 'How purchases from the supplier run', enum: PURCHASE_TYPES })
  purchaseType: PurchaseType;

  @ApiProperty({ description: "Whether the supplier's purchases need approval" })
  approvalEnabled: boolean;

  @ApiProperty({ type: [String], description: 'Users any one of whom approves' })
  approverUserIds: string[];

  @ApiProperty({ type: [String], description: 'Names of those users' })
  approverNames: string[];

  @ApiProperty({
    type: () => CurrencyAmountDto,
    description: 'Total from which approval is needed, in the order currency; zero means every purchase',
  })
  approvalThreshold: CurrencyAmountDto;

  @ApiProperty({ description: 'Whether receipts go through quality check' })
  qualityCheckEnabled: boolean;

  @ApiProperty({ description: 'Percent an invoice price may exceed the ordered price before it is held' })
  priceTolerancePct: number;

  @ApiProperty({
    description:
      'Percent an invoice price may differ from an estimated ordered price before it is held; null never holds an estimated price',
    type: Number,
    nullable: true,
  })
  estimatedPriceTolerancePct: number | null;

  @ApiProperty({ description: 'Percent an invoice quantity may exceed the received quantity before it is held' })
  qtyTolerancePct: number;

  @ApiProperty({
    type: () => CurrencyAmountDto,
    description: 'Amount an invoice line may exceed its expected amount before it is held, in the order currency',
  })
  amountTolerance: CurrencyAmountDto;

  @ApiPropertyOptional({
    description: "Order contact: the person's party ID, a contact of the supplier company",
    type: String,
    nullable: true,
  })
  orderPersonId: string | null;

  @ApiPropertyOptional({ description: 'Job title of the order contact', type: String, nullable: true })
  orderContactLabel: string | null;

  @ApiPropertyOptional({ description: 'Name of the order contact', type: String, nullable: true })
  orderContactName: string | null;

  @ApiPropertyOptional({
    description: 'Email communication POs go to, of the supplier company or the order contact',
    type: String,
    nullable: true,
  })
  orderEmailCommunicationId: string | null;

  @ApiPropertyOptional({ description: 'The order email address', type: String, nullable: true })
  orderEmail: string | null;

  @ApiPropertyOptional({
    description: 'Phone communication for orders, of the supplier company or the order contact',
    type: String,
    nullable: true,
  })
  orderPhoneCommunicationId: string | null;

  @ApiPropertyOptional({ description: 'The order phone number', type: String, nullable: true })
  orderPhone: string | null;

  @ApiPropertyOptional({
    description: "Address orders are sent to, one of the supplier company's addresses",
    type: String,
    nullable: true,
  })
  orderAddressId: string | null;

  @ApiPropertyOptional({
    description: 'The order address on one line: line 1, line 2, city, region postal code, country code',
    type: String,
    nullable: true,
    example: '12 MG Road, Indiranagar, Bengaluru, KA 560038, IN',
  })
  orderAddress: string | null;

  @ApiPropertyOptional({ description: 'Incoterms rule', type: String, nullable: true })
  incoterms: string | null;

  @ApiPropertyOptional({ description: 'Named place of the Incoterms rule', type: String, nullable: true })
  incotermsPlace: string | null;

  @ApiPropertyOptional({
    type: () => CurrencyAmountDto,
    description: 'Least a PO may total, in the order currency',
    nullable: true,
  })
  minOrderValue: CurrencyAmountDto | null;

  @ApiProperty({ description: 'Whether the supplier must confirm each PO' })
  confirmationRequired: boolean;

  @ApiProperty({
    description: 'Whether buying is blocked here: by the purchasing organization or organization-wide',
  })
  purchasingBlocked: boolean;

  @ApiProperty({
    description: 'Whether the supplier is active here: active organization-wide and in the purchasing organization',
  })
  isActive: boolean;

  @ApiProperty({ description: 'ISO timestamp the supplier was enrolled' })
  createdAt: string;

  @ApiProperty({ description: 'ISO timestamp of the last change' })
  updatedAt: string;
}
