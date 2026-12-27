import {
  OUTBOUND_DELIVERY_SHIPMENT_STATUSES,
  OUTBOUND_DELIVERY_STATUSES,
  OUTBOUND_DELIVERY_STEPS,
} from '@commerce/outbound-deliveries/outbound-delivery-statuses';
import { ExchangeRatioDto } from '@commerce/purchase-orders/dto/request/exchange-ratio.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AddressDto } from '@vritti/api-sdk/address';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import {
  ORDER_ACTIONS,
  ORDER_CHANNELS,
  ORDER_EDIT_LOCKS,
  ORDER_PAYMENT_STATUSES,
  ORDER_STATUSES,
  ORDER_TYPES,
  type OrderEditLockValue,
} from '../../order-statuses';

export class OrderItemPriceResponseDto {
  @ApiProperty({ description: 'The step of the pricing scheme', example: 10 })
  stepNumber: number;

  @ApiProperty({
    enum: ['ELEMENT', 'SUBTOTAL'],
    description: 'A price element’s value, or a subtotal of the steps before it',
  })
  kind: 'ELEMENT' | 'SUBTOTAL';

  @ApiProperty({
    description: 'The price element, the tax, or the subtotal’s label, as it read when the order was placed',
  })
  name: string;

  @ApiProperty({
    description:
      'What a percent was taken of, in minor units (bigint serialized as string); null for an amount or a subtotal',
    type: String,
    nullable: true,
  })
  basis: string | null;

  @ApiProperty({ description: 'The percent applied; null for an amount or a subtotal', type: Number, nullable: true })
  percent: number | null;

  @ApiProperty({
    description:
      'The amount applied per the price record’s own unit, in minor units (bigint serialized as string); null for a percent or a subtotal',
    type: String,
    nullable: true,
  })
  rate: string | null;

  @ApiProperty({
    description:
      'What the step came to for the line’s whole quantity, negative for a discount, in minor units (bigint serialized as string)',
  })
  value: string;

  @ApiProperty({ description: 'A price a later price took the place of; shown, not part of the line’s value' })
  isReplaced: boolean;

  @ApiProperty({ description: 'Shown for information only; not part of the line’s value' })
  isStatistical: boolean;

  @ApiProperty({ description: 'Left out by an exclusion rule of the pricing scheme; not part of the line’s value' })
  isExcluded: boolean;

  @ApiProperty({ description: 'A tax: part of what is charged, not of the line’s value before tax' })
  isTax: boolean;
}

export class OrderItemResponseDto {
  @ApiProperty({ description: 'Order item ID' })
  id: string;

  @ApiProperty({ description: 'Built when the order was placed — the offering’s name and the variant’s facets' })
  name: string;

  @ApiPropertyOptional({ description: "The item's SKU or the variant's code, as copied onto the line", nullable: true })
  code: string | null;

  @ApiProperty({ description: 'Quantity ordered' })
  quantity: number;

  @ApiProperty({ description: 'How many of the ordered quantity left on its deliveries' })
  deliveredQuantity: number;

  @ApiProperty({ description: 'How many will not go: cancelled, or left behind when its delivery went short' })
  cancelledQuantity: number;

  @ApiProperty({ description: 'Unit price at time of order, in minor units (bigint serialized as string)' })
  unitPrice: string;

  @ApiProperty({ description: 'Tax rate applied' })
  taxRate: number;

  @ApiProperty({ description: 'Tax amount for this line item in minor units (bigint serialized as string)' })
  taxAmount: string;

  @ApiProperty({ description: 'Subtotal before tax in minor units (bigint serialized as string)' })
  subtotal: string;

  @ApiProperty({ description: 'Total including tax in minor units (bigint serialized as string)' })
  total: string;

  @ApiPropertyOptional({ description: 'Special instructions', nullable: true })
  notes: string | null;

  @ApiProperty({
    type: () => [OrderItemPriceResponseDto],
    description:
      'How the pricing scheme arrived at the line’s value, in the order it worked the steps out; empty for a line staff priced by hand',
  })
  prices: OrderItemPriceResponseDto[];
}

export class OrderResponseDto {
  @ApiProperty({ description: 'Order ID' })
  id: string;

  @ApiProperty({ description: 'Sequential order number', example: 'ORD-00001' })
  orderNumber: string;

  @ApiProperty({ description: 'Order type', example: 'DINE_IN', enum: ORDER_TYPES })
  type: string;

  @ApiProperty({ description: 'Where the order came from', example: 'STAFF', enum: ORDER_CHANNELS })
  channel: string;

  @ApiPropertyOptional({ description: 'Sales channel ID used for catalog price resolution', nullable: true })
  channelId: string | null;

  @ApiProperty({ description: 'Current order status', example: 'UNFULFILLED', enum: ORDER_STATUSES })
  status: string;

  @ApiPropertyOptional({
    description: 'Where its latest delivery stands at the site; null until it has one',
    enum: OUTBOUND_DELIVERY_STATUSES,
    nullable: true,
  })
  deliveryStatus: string | null;

  @ApiPropertyOptional({
    description: 'Where that delivery stands with its courier; null when nobody ships it',
    enum: OUTBOUND_DELIVERY_SHIPMENT_STATUSES,
    nullable: true,
  })
  shipmentStatus: string | null;

  @ApiPropertyOptional({
    description: 'Where the order’s money stands; null on a B2B order, whose money is settled on its billing',
    example: 'PAID',
    enum: ORDER_PAYMENT_STATUSES,
    nullable: true,
  })
  paymentStatus: string | null;

  @ApiProperty({ description: 'True while the order is paused; nothing moves until the hold is lifted' })
  onHold: boolean;

  @ApiPropertyOptional({
    description: 'Where its latest delivery stands on its way to the customer; null until it has one',
    example: 'PACKING',
    enum: OUTBOUND_DELIVERY_STEPS,
    nullable: true,
  })
  deliveryStep: string | null;

  @ApiProperty({ description: 'What staff can do to the order now', enum: ORDER_ACTIONS, isArray: true })
  availableActions: string[];

  @ApiPropertyOptional({ description: 'Customer name', nullable: true })
  customerName: string | null;

  @ApiPropertyOptional({ description: 'Customer phone', nullable: true })
  customerPhone: string | null;

  @ApiPropertyOptional({
    description: 'Where a delivery order goes, as it read when the order was placed',
    type: AddressDto,
    nullable: true,
  })
  shipmentAddress: AddressDto | null;

  @ApiProperty({ description: 'Subtotal before tax and charges, in minor units (bigint serialized as string)' })
  subtotal: string;

  @ApiProperty({ description: 'Total tax amount in minor units (bigint serialized as string)' })
  taxAmount: string;

  @ApiProperty({ description: 'Service charge in minor units (bigint serialized as string)' })
  serviceCharge: string;

  @ApiProperty({ description: 'Delivery charge in minor units (bigint serialized as string)' })
  deliveryCharge: string;

  @ApiProperty({ description: 'Discount amount in minor units (bigint serialized as string)' })
  discountAmount: string;

  @ApiProperty({ description: 'Final total amount in minor units (bigint serialized as string)' })
  totalAmount: string;

  @ApiProperty({ description: 'Currency of the amounts', example: 'INR' })
  currencyCode: string;

  @ApiProperty({
    description:
      "What the document's currency is worth in the currency of its legal entity, as two whole numbers; 1 to 1 when they are the same",
    type: () => ExchangeRatioDto,
  })
  exchangeRate: ExchangeRatioDto;

  @ApiProperty({
    description: 'True when a payment landed after the order or its checkout was cancelled — for staff to review',
  })
  needsReview: boolean;

  @ApiProperty({ description: 'ISO timestamp when order was placed' })
  placedAt: string;

  @ApiProperty({ description: 'ISO timestamp of creation' })
  createdAt: string;

  @ApiProperty({ description: 'ISO timestamp of last update' })
  updatedAt: string;
}

export class OrderB2bResponseDto {
  @ApiProperty({ description: "The buying site's purchase order number", example: 'PO-00012' })
  purchaseOrderNumber: string;

  @ApiProperty({ description: 'Whether a customer invoice follows each delivery' })
  invoiceExpected: boolean;
}

export class OrderDetailResponseDto extends OrderResponseDto {
  @ApiPropertyOptional({ description: 'Order notes', nullable: true })
  notes: string | null;

  @ApiPropertyOptional({ description: 'Why the order is on hold', nullable: true })
  holdReason: string | null;

  @ApiPropertyOptional({ description: 'ISO timestamp when the order was handed over', nullable: true })
  fulfilledAt: string | null;

  @ApiPropertyOptional({ description: 'ISO timestamp when the customer received the order', nullable: true })
  deliveredAt: string | null;

  @ApiPropertyOptional({ description: 'ISO timestamp when order was completed', nullable: true })
  completedAt: string | null;

  @ApiPropertyOptional({ description: 'ISO timestamp when order was cancelled', nullable: true })
  cancelledAt: string | null;

  @ApiPropertyOptional({
    description: 'True when the customer cancelled the order, false when staff did; null on an order nobody cancelled',
    nullable: true,
  })
  cancelledByCustomer: boolean | null;

  @ApiPropertyOptional({ description: 'The payment intent that paid the order', nullable: true })
  paymentIntentId: string | null;

  @ApiPropertyOptional({ description: 'The checkout the order was paid through', nullable: true })
  checkoutId: string | null;

  @ApiProperty({ type: CurrencyAmountDto, description: 'What staff recorded as paid towards the order by hand' })
  paidAmount: CurrencyAmountDto;

  @ApiPropertyOptional({
    description: "Why staff cannot change the order's items now; null while they can",
    enum: ORDER_EDIT_LOCKS,
    nullable: true,
  })
  itemsLock: OrderEditLockValue | null;

  @ApiPropertyOptional({
    description: "Why staff cannot change the order's delivery charge and discount now; null while they can",
    enum: ORDER_EDIT_LOCKS,
    nullable: true,
  })
  chargesLock: OrderEditLockValue | null;

  @ApiProperty({ description: 'Order line items', type: [OrderItemResponseDto] })
  items: OrderItemResponseDto[];

  @ApiPropertyOptional({
    type: OrderB2bResponseDto,
    description: 'The purchase order a B2B order supplies; null on a shop order',
    nullable: true,
  })
  b2b: OrderB2bResponseDto | null;
}
