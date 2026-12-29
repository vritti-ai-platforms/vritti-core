import {
  PURCHASE_FLOW_STEPS,
  type PurchaseFlowStep,
  type PurchaseInvoiceMatching,
  PurchaseInvoiceMatchingValues,
} from '@commerce/purchases/constants/purchase-controls.constants';
import { PurchaseControlsResponseDto } from '@commerce/purchases/dto/response/purchase-way-response.dto';
import { SupplyingSiteResponseDto } from '@commerce/suppliers/dto/response/supplying-site-response.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AddressDto } from '@vritti/api-sdk/address';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';

export class SupplierPoEnrollmentResponseDto extends PurchaseControlsResponseDto {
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

  @ApiProperty({ description: 'Payment term orders carry' })
  paymentTermId: string;

  @ApiProperty({ description: 'Name of that payment term' })
  paymentTermName: string;

  @ApiProperty({
    description: 'The documents buying from the supplier goes through, in order',
    enum: PURCHASE_FLOW_STEPS,
    isArray: true,
  })
  flowSteps: PurchaseFlowStep[];

  @ApiProperty({
    description:
      'What each order line starts matching its supplier invoice to: the goods received, or the order, so the invoice may come before the goods',
    enum: PurchaseInvoiceMatchingValues,
  })
  invoiceMatching: PurchaseInvoiceMatching;

  @ApiProperty({ description: 'Percent less than ordered that still completes the delivery', example: 0 })
  underDeliveryTolerancePct: number;

  @ApiProperty({ description: 'Percent more than ordered that is accepted; 0 when any quantity is', example: 0 })
  overDeliveryTolerancePct: number;

  @ApiProperty({ description: 'Whether any quantity over what is ordered is accepted' })
  unlimitedOverDelivery: boolean;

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
    description: 'The order address',
    type: AddressDto,
    nullable: true,
  })
  orderAddress: AddressDto | null;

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
