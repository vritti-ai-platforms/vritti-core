import type { Address } from '@vritti/quantum-ui/address';
import type { CurrencyCode, CurrencyValue } from '@vritti/quantum-ui/currency';
import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z, zodCurrencyCode, zodCurrencyField, zodNumericField } from '@vritti/quantum-ui/zod';
import type { ExchangeRatio } from '@/utils/exchangeRatio';
import type {
  OutboundDeliveryShipmentStatus,
  OutboundDeliveryStatus,
  OutboundDeliveryStep,
} from './outbound-deliveries';

export type OrderType = 'DINE_IN' | 'TAKEAWAY' | 'DELIVERY' | 'B2B';
export type OrderChannel = 'ONLINE' | 'WALK_IN' | 'STAFF' | 'PURCHASE_ORDER';
export type OrderStatus =
  | 'UNFULFILLED'
  | 'FULFILLED'
  | 'PARTIALLY_FULFILLED'
  | 'CANCELLED_BEFORE_FULFILLMENT'
  | 'CANCELLED_AFTER_FULFILLMENT'
  | 'RETURN_INITIATED'
  | 'RETURNED';
export const OrderChannelValues = {
  ONLINE: 'ONLINE',
  WALK_IN: 'WALK_IN',
  STAFF: 'STAFF',
  PURCHASE_ORDER: 'PURCHASE_ORDER',
} as const satisfies Record<OrderChannel, OrderChannel>;

export const OrderStatusValues = {
  UNFULFILLED: 'UNFULFILLED',
  FULFILLED: 'FULFILLED',
  PARTIALLY_FULFILLED: 'PARTIALLY_FULFILLED',
  CANCELLED_BEFORE_FULFILLMENT: 'CANCELLED_BEFORE_FULFILLMENT',
  CANCELLED_AFTER_FULFILLMENT: 'CANCELLED_AFTER_FULFILLMENT',
  RETURN_INITIATED: 'RETURN_INITIATED',
  RETURNED: 'RETURNED',
} as const satisfies Record<OrderStatus, OrderStatus>;

export type OrderMoneyStatus =
  | 'UNPAID'
  | 'PAID'
  | 'PARTIALLY_PAID'
  | 'COD'
  | 'COD_PAID'
  | 'REFUND_INITIATED'
  | 'PARTIALLY_REFUNDED'
  | 'REFUNDED'
  | 'REFUND_FAILED';

// What staff can do to an order; packing and shipping are its deliveries'. The server says which it offers
export type OrderAction = 'CANCEL' | 'START_RETURN' | 'MARK_RETURNED' | 'HOLD' | 'RELEASE_HOLD';

// One step of the pricing scheme that priced a line, as it was when the order was placed; amounts are minor units
export interface OrderItemPriceData {
  stepNumber: number;
  kind: 'ELEMENT' | 'SUBTOTAL';
  name: string;
  basis: string | null;
  percent: number | null;
  rate: string | null;
  value: string;
  isReplaced: boolean;
  isStatistical: boolean;
  isExcluded: boolean;
  isTax: boolean;
}

export interface OrderItemData {
  id: string;
  name: string;
  // The SKU of the item an order staff took, or the variant's code; null on lines placed before codes were kept
  code: string | null;
  quantity: number;
  // How many left on its deliveries
  deliveredQuantity: number;
  // How many will not go: cancelled with the order, or left behind when its delivery went short
  cancelledQuantity: number;
  unitPrice: string;
  taxRate: number;
  taxAmount: string;
  subtotal: string;
  total: string;
  notes: string | null;
  // How the pricing scheme arrived at the line's value; empty for a line staff priced by hand
  prices: OrderItemPriceData[];
}

export interface OrderData {
  id: string;
  orderNumber: string;
  type: OrderType;
  channel: OrderChannel;
  status: OrderStatus;
  // Where its latest delivery stands; null until it has one
  deliveryStatus: OutboundDeliveryStatus | null;
  // Where that delivery stands with its courier; null when nobody ships it
  shipmentStatus: OutboundDeliveryShipmentStatus | null;
  // Null on a B2B order, whose money is settled on its billing
  paymentStatus: OrderMoneyStatus | null;
  // Paused: nothing moves until staff lift the hold
  onHold: boolean;
  // Where its latest delivery stands on its way to the customer; null until it has one
  deliveryStep: OutboundDeliveryStep | null;
  availableActions: OrderAction[];
  customerName: string | null;
  customerPhone: string | null;
  // Where a delivery order goes, as it read when the order was placed
  shipmentAddress: Address | null;
  subtotal: string;
  taxAmount: string;
  serviceCharge: string;
  deliveryCharge: string;
  discountAmount: string;
  totalAmount: string;
  currencyCode: CurrencyCode;
  // What the order's currency is worth in the currency of its site's legal entity
  exchangeRate: ExchangeRatio;
  // A payment landed after the order or its checkout was cancelled
  needsReview: boolean;
  placedAt: string;
  createdAt: string;
  updatedAt: string;
}

// Why staff cannot change an order's items or charges now
export const OrderEditLockValues = {
  NOT_STAFF_ORDER: 'NOT_STAFF_ORDER',
  NOT_UNFULFILLED: 'NOT_UNFULFILLED',
  ON_HOLD: 'ON_HOLD',
  STOCK_SET_ASIDE: 'STOCK_SET_ASIDE',
} as const;
export type OrderEditLock = (typeof OrderEditLockValues)[keyof typeof OrderEditLockValues];

export interface OrderDetail extends OrderData {
  items: OrderItemData[];
  // What staff recorded as paid towards the order by hand
  paidAmount: CurrencyValue;
  // Why staff cannot change its items, or its delivery charge and discount, now; null while they can
  itemsLock: OrderEditLock | null;
  chargesLock: OrderEditLock | null;
  notes: string | null;
  holdReason: string | null;
  fulfilledAt: string | null;
  deliveredAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  // True when the customer cancelled it, false when staff did; null on an order nobody cancelled
  cancelledByCustomer: boolean | null;
  // The payment the order was paid with, and the checkout it was paid through
  paymentIntentId: string | null;
  checkoutId: string | null;
  // The buying site's PO a B2B order supplies, and whether an invoice follows each delivery; null on a shop order
  b2b: OrderB2b | null;
}

export interface OrderB2b {
  purchaseOrderNumber: string;
  invoiceExpected: boolean;
}

// A delivery the order goes or went out on, with the customer invoice it was billed on
export interface OrderOutboundDelivery {
  id: string;
  deliveryNumber: string;
  status: OutboundDeliveryStatus;
  shipmentStatus: OutboundDeliveryShipmentStatus | null;
  step: OutboundDeliveryStep;
  // When it left; null while it is still at the site
  goodsIssuedAt: string | null;
  logisticsShipmentId: string | null;
  // When this site took it back; null while it stands
  reversedAt: string | null;
  transportDocument: { name: string; number: string; date: string } | null;
  invoice: { id: string; invoiceNumber: string } | null;
}

export type OrderPaymentStatus =
  | 'CREATED'
  | 'REQUIRES_ACTION'
  | 'PROCESSING'
  | 'SUCCEEDED'
  | 'FAILED'
  | 'CANCELED'
  | 'EXPIRED'
  | 'REFUND_PENDING'
  | 'REFUNDED'
  | 'REFUND_FAILED';

export const OrderDifferenceRefundStatusValues = {
  PENDING: 'PENDING',
  REFUNDED: 'REFUNDED',
  FAILED: 'FAILED',
} as const;

export interface OrderDifferenceRefund {
  amount: CurrencyValue;
  status: (typeof OrderDifferenceRefundStatusValues)[keyof typeof OrderDifferenceRefundStatusValues];
  failureMessage: string | null;
  refundedAt: string | null;
}

// One payment of the order's checkout
export interface OrderPayment {
  id: string;
  gatewayCode: string;
  method: string | null;
  amount: CurrencyValue;
  status: OrderPaymentStatus;
  providerOrderId: string | null;
  providerPaymentId: string | null;
  succeededAt: string | null;
  // When the gateway confirmed the refund
  refundedAt: string | null;
  // The gateway's id for the refund, and why it refused the last one
  refundReference: string | null;
  refundFailureMessage: string | null;
  // The payment the order was paid with
  usedForOrder: boolean;
  // Received but used by no order, or its refund failed — staff may refund it
  refundable: boolean;
  // The payment is for more than this order: a checkout across stores is paid once for all of them
  coversOtherOrders: boolean;
  // What the order came to less once its goods were weighed, refunded on the payment it was paid with
  differenceRefund: OrderDifferenceRefund | null;
  createdAt: string;
}

// How many rows each tab of an order's pages lists
export interface OrderCounts {
  itemCount: number;
  // The payments of its checkout
  paymentCount: number;
  // The payments staff recorded by hand
  manualPaymentCount: number;
}

// An order as the orders table lists it
export interface OrderRow extends OrderData {
  packageCount: number;
  // Units ordered across its lines
  itemQuantity: number;
  // Grams across its packages; null until it has packages and every one of them is sealed
  packedWeightGrams: number | null;
}

export type OrdersTableResponse = TableResponse<OrderRow>;

// The order types staff take an order for: delivered to the customer, or picked up at the store
export const StaffOrderTypeValues = {
  DELIVERY: 'DELIVERY',
  TAKEAWAY: 'TAKEAWAY',
} as const;
export type StaffOrderType = (typeof StaffOrderTypeValues)[keyof typeof StaffOrderTypeValues];

export const STAFF_ORDER_TYPE_OPTIONS: { value: StaffOrderType; label: string }[] = [
  { value: StaffOrderTypeValues.DELIVERY, label: 'Delivery' },
  { value: StaffOrderTypeValues.TAKEAWAY, label: 'Pickup' },
];

const staffOrderFields = {
  partyId: z.uuid('Customer is required'),
  partyCommunicationId: z.uuid('Phone is required'),
  notes: z.string().trim(),
};

// An order staff take for a saved customer: the phone to reach them on and, for a delivery, the address it goes to
export const createOrderSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal(StaffOrderTypeValues.DELIVERY),
    ...staffOrderFields,
    partyAddressId: z.uuid('Address is required'),
  }),
  z.object({ type: z.literal(StaffOrderTypeValues.TAKEAWAY), ...staffOrderFields }),
]);

export type CreateOrderFormData = z.infer<typeof createOrderSchema>;

interface StaffOrderPayloadFields {
  partyId: string;
  partyCommunicationId: string;
  notes?: string;
}

export type CreateOrderPayload =
  | (StaffOrderPayloadFields & { type: typeof StaffOrderTypeValues.DELIVERY; partyAddressId: string })
  | (StaffOrderPayloadFields & { type: typeof StaffOrderTypeValues.TAKEAWAY });

export interface CreatedOrder {
  id: string;
  orderNumber: string;
}

// The order as the API takes it: blank notes left out, the address sent on a delivery order only
export function toCreateOrderPayload(data: CreateOrderFormData): CreateOrderPayload {
  const fields = {
    partyId: data.partyId,
    partyCommunicationId: data.partyCommunicationId,
    ...(data.notes ? { notes: data.notes } : {}),
  };
  if (data.type === StaffOrderTypeValues.DELIVERY) {
    return { ...fields, type: data.type, partyAddressId: data.partyAddressId };
  }
  return { ...fields, type: data.type };
}

// A money field the form requires: the currency field's checks, then the amount known to be there
function requiredAmount(required: string, positive: boolean) {
  return zodCurrencyField({ required, positive }).pipe(z.object({ currency: zodCurrencyCode(), value: z.string() }));
}

const lineQuantity = zodNumericField({ required: 'How many?', integer: true, min: 1, minMessage: 'At least one' });
const lineTaxRate = zodNumericField({ required: 'Tax rate is required', min: 0, max: 100, maxMessage: 'At most 100%' });
const linePrice = requiredAmount('Price is required', false);

export const ORDER_ITEMS_BULK_LIMIT = 100;

// Inventory items the site carries added to an order staff placed, each in its stock unit at the price staff set
export const addOrderItemsSchema = z.object({
  items: z
    .array(
      z.object({
        inventoryItemId: z.uuid('Item is required'),
        quantity: lineQuantity,
        unitPrice: linePrice,
        taxRate: lineTaxRate,
      }),
    )
    .min(1, 'Pick at least one item')
    .max(ORDER_ITEMS_BULK_LIMIT, `At most ${ORDER_ITEMS_BULK_LIMIT} items at a time`),
});

export type AddOrderItemsFormValues = z.input<typeof addOrderItemsSchema>;
export type AddOrderItemsFormData = z.output<typeof addOrderItemsSchema>;

export const updateOrderItemSchema = z.object({
  quantity: lineQuantity,
  unitPrice: linePrice,
  taxRate: lineTaxRate,
});

export type UpdateOrderItemFormValues = z.input<typeof updateOrderItemSchema>;
export type UpdateOrderItemFormData = z.output<typeof updateOrderItemSchema>;

export interface AddOrderItemPayload {
  inventoryItemId: string;
  quantity: number;
  unitPrice: CurrencyValue;
  taxRate: number;
}

export interface AddOrderItemsVars {
  id: string;
  items: AddOrderItemPayload[];
}

export interface UpdateOrderItemVars {
  id: string;
  itemId: string;
  quantity: number;
  unitPrice: CurrencyValue;
  taxRate: number;
}

export interface OrderItemRef {
  id: string;
  itemId: string;
}

export interface CreatedOrderItem {
  id: string;
}

export const orderChargesSchema = z.object({
  deliveryCharge: requiredAmount('Delivery charge is required', false),
  discountAmount: requiredAmount('Discount is required', false),
});

export type OrderChargesFormValues = z.input<typeof orderChargesSchema>;
export type OrderChargesFormData = z.output<typeof orderChargesSchema>;

export interface UpdateOrderChargesVars {
  id: string;
  deliveryCharge: CurrencyValue;
  discountAmount: CurrencyValue;
}

// The payment statuses staff set by hand; the refund statuses follow the gateway's refunds
export const StaffPaymentStatusValues = {
  UNPAID: 'UNPAID',
  PARTIALLY_PAID: 'PARTIALLY_PAID',
  PAID: 'PAID',
  COD: 'COD',
  COD_PAID: 'COD_PAID',
} as const;
export type StaffPaymentStatus = (typeof StaffPaymentStatusValues)[keyof typeof StaffPaymentStatusValues];

export const STAFF_PAYMENT_STATUS_OPTIONS: { value: StaffPaymentStatus; label: string }[] = [
  { value: StaffPaymentStatusValues.UNPAID, label: 'Unpaid' },
  { value: StaffPaymentStatusValues.PARTIALLY_PAID, label: 'Partially paid' },
  { value: StaffPaymentStatusValues.PAID, label: 'Paid' },
  { value: StaffPaymentStatusValues.COD, label: 'Cash on delivery' },
  { value: StaffPaymentStatusValues.COD_PAID, label: 'Cash on delivery collected' },
];

export const setOrderPaymentStatusSchema = z.object({
  paymentStatus: z.enum(
    [
      StaffPaymentStatusValues.UNPAID,
      StaffPaymentStatusValues.PARTIALLY_PAID,
      StaffPaymentStatusValues.PAID,
      StaffPaymentStatusValues.COD,
      StaffPaymentStatusValues.COD_PAID,
    ],
    { message: 'Payment status is required' },
  ),
});

export type SetOrderPaymentStatusFormData = z.infer<typeof setOrderPaymentStatusSchema>;

export interface SetOrderPaymentStatusVars {
  id: string;
  paymentStatus: StaffPaymentStatus;
}

// Whether the order's money status is one staff set by hand, rather than one a gateway refund gave it
export function isStaffPaymentStatus(status: OrderMoneyStatus | null): status is StaffPaymentStatus {
  return STAFF_PAYMENT_STATUS_OPTIONS.some((option) => option.value === status);
}

// How staff were paid for an order outside any gateway
export const OrderPaymentMethodValues = {
  CASH: 'CASH',
  UPI: 'UPI',
  BANK_TRANSFER: 'BANK_TRANSFER',
  CARD: 'CARD',
  OTHER: 'OTHER',
} as const;
export type OrderPaymentMethod = (typeof OrderPaymentMethodValues)[keyof typeof OrderPaymentMethodValues];

export const ORDER_PAYMENT_METHOD_LABELS: Record<OrderPaymentMethod, string> = {
  CASH: 'Cash',
  UPI: 'UPI',
  BANK_TRANSFER: 'Bank transfer',
  CARD: 'Card',
  OTHER: 'Other',
};

export const ORDER_PAYMENT_METHOD_OPTIONS = Object.values(OrderPaymentMethodValues).map((value) => ({
  value,
  label: ORDER_PAYMENT_METHOD_LABELS[value],
}));

// One payment staff recorded against an order by hand
export interface OrderManualPayment {
  id: string;
  amount: CurrencyValue;
  method: OrderPaymentMethod;
  reference: string | null;
  paidAt: string;
  notes: string | null;
  createdAt: string;
}

export const orderManualPaymentSchema = z.object({
  amount: requiredAmount('Amount is required', true),
  method: z.enum(
    [
      OrderPaymentMethodValues.CASH,
      OrderPaymentMethodValues.UPI,
      OrderPaymentMethodValues.BANK_TRANSFER,
      OrderPaymentMethodValues.CARD,
      OrderPaymentMethodValues.OTHER,
    ],
    { message: 'Method is required' },
  ),
  reference: z.string().trim().max(100, 'Reference must be 100 characters or less'),
  paidAt: z
    .string({ error: 'When it was paid is required' })
    .refine((value) => !Number.isNaN(Date.parse(value)), 'When it was paid is required'),
  notes: z.string().trim().max(1000, 'Notes must be 1000 characters or less'),
});

export type OrderManualPaymentFormValues = z.input<typeof orderManualPaymentSchema>;
export type OrderManualPaymentFormData = z.output<typeof orderManualPaymentSchema>;

export interface OrderManualPaymentPayload {
  amount: CurrencyValue;
  method: OrderPaymentMethod;
  reference?: string;
  paidAt: string;
  notes?: string;
}

export interface CreateOrderManualPaymentVars extends OrderManualPaymentPayload {
  id: string;
}

export interface UpdateOrderManualPaymentVars extends OrderManualPaymentPayload {
  id: string;
  paymentId: string;
}

export interface OrderManualPaymentRef {
  id: string;
  paymentId: string;
}

export interface CreatedOrderManualPayment {
  id: string;
}

// The recorded payment as the API takes it, blank reference and notes left out
export function toOrderManualPaymentPayload(data: OrderManualPaymentFormData): OrderManualPaymentPayload {
  return {
    amount: data.amount,
    method: data.method,
    paidAt: new Date(data.paidAt).toISOString(),
    ...(data.reference ? { reference: data.reference } : {}),
    ...(data.notes ? { notes: data.notes } : {}),
  };
}

export const holdOrderSchema = z.object({
  reason: z.string().trim().min(1, 'Reason is required').max(500, 'Reason must be 500 characters or fewer'),
});

export type HoldOrderFormData = z.infer<typeof holdOrderSchema>;
