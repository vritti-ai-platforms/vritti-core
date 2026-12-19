import type { Address } from '@vritti/quantum-ui/address';
import type { CurrencyCode, CurrencyValue } from '@vritti/quantum-ui/currency';
import Decimal from '@vritti/quantum-ui/decimal';
import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z, zodAddressField, zodCurrencyCode, zodCurrencyField, zodNumericField } from '@vritti/quantum-ui/zod';

export type OrderType = 'DINE_IN' | 'TAKEAWAY' | 'DELIVERY' | 'B2B';
export type OrderChannel = 'ONLINE' | 'WALK_IN' | 'STAFF' | 'PURCHASE_ORDER';
export type OrderStatus =
  | 'UNFULFILLED'
  | 'PACKING_IN_PROGRESS'
  | 'SHIPMENT_PENDING'
  | 'READY_FOR_PICKUP'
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
  PACKING_IN_PROGRESS: 'PACKING_IN_PROGRESS',
  SHIPMENT_PENDING: 'SHIPMENT_PENDING',
  READY_FOR_PICKUP: 'READY_FOR_PICKUP',
  FULFILLED: 'FULFILLED',
  PARTIALLY_FULFILLED: 'PARTIALLY_FULFILLED',
  CANCELLED_BEFORE_FULFILLMENT: 'CANCELLED_BEFORE_FULFILLMENT',
  CANCELLED_AFTER_FULFILLMENT: 'CANCELLED_AFTER_FULFILLMENT',
  RETURN_INITIATED: 'RETURN_INITIATED',
  RETURNED: 'RETURNED',
} as const satisfies Record<OrderStatus, OrderStatus>;

export type OrderShipmentStatus =
  | 'NOT_SHIPPED'
  | 'PICKUP_PENDING'
  | 'IN_TRANSIT'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'DELIVERY_FAILED'
  | 'RETURNING'
  | 'RETURNED'
  | 'LOST'
  | 'CANCELLED';
// Where the order's money stands; a payment's own status is OrderPaymentStatus below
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

// Where the order stands on its way to the customer, read from its order and shipment status together
export type OrderStep =
  | 'PLACED'
  | 'PACKING'
  | 'READY_FOR_PICKUP'
  | 'IN_TRANSIT'
  | 'OUT_FOR_DELIVERY'
  | 'HANDED_OVER'
  | 'DELIVERED'
  | 'RETURNING'
  | 'RETURNED';

// What staff can do to an order; the server says which of them an order offers
export type OrderAction =
  | 'START_PACKING'
  | 'MARK_PACKED'
  | 'HAND_OVER'
  | 'SEND_OUT_FOR_DELIVERY'
  | 'MARK_DELIVERED'
  | 'MARK_DELIVERY_FAILED'
  | 'RETURN_TO_ORIGIN'
  | 'MARK_RETURN_RECEIVED'
  | 'MARK_LOST'
  | 'START_RETURN'
  | 'MARK_RETURNED'
  | 'CANCEL'
  | 'HOLD'
  | 'RELEASE_HOLD'
  | 'UNDO_PICK_LIST'
  | 'UNDO_PACKING';

export interface OrderItemData {
  id: string;
  name: string;
  // The SKU of the item an order staff took, or the variant's code; null on lines placed before codes were kept
  code: string | null;
  quantity: number;
  // How many are packed to go, then handed over; fewer than ordered when stock ran short
  fulfilledQuantity: number;
  // On a B2B order, how many left on earlier deliveries; fulfilled and allocated then count the delivery being packed
  shippedQuantity: number;
  // How many have stock set aside for them; fewer than ordered while stock is short
  allocatedQuantity: number;
  unitPrice: string;
  taxRate: number;
  taxAmount: string;
  subtotal: string;
  total: string;
  notes: string | null;
}

export interface OrderData {
  id: string;
  orderNumber: string;
  type: OrderType;
  channel: OrderChannel;
  status: OrderStatus;
  // Null for an order nobody ships
  shipmentStatus: OrderShipmentStatus | null;
  // Null on a B2B order, whose money is settled on its billing
  paymentStatus: OrderMoneyStatus | null;
  // Paused: nothing moves until staff lift the hold
  onHold: boolean;
  step: OrderStep;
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

// One hand-over of an order, with the customer invoice it was billed on
export interface OrderDelivery {
  id: string;
  deliveryNumber: string;
  handedOverAt: string;
  logisticsShipmentId: string | null;
  // When this site took it back; null while it stands
  reversedAt: string | null;
  transportDocument: { name: string; number: string; date: string } | null;
  invoice: { id: string; invoiceNumber: string } | null;
}

// The transport document a B2B order's next delivery travels with, as the rule of the place it is sent from asks
export interface OrderTransportDocument {
  documentName: string;
  threshold: CurrencyValue;
  value: CurrencyValue;
  required: boolean;
  number: string | null;
  date: string | null;
}

export const setOrderTransportDocumentSchema = z.object({
  number: z.string({ error: 'Document number is required' }).min(1, 'Document number is required').max(100),
  date: z.string({ error: 'Document date is required' }).min(1, 'Document date is required'),
});
export type SetOrderTransportDocumentFormData = z.infer<typeof setOrderTransportDocumentSchema>;

export interface SetOrderTransportDocumentVars extends SetOrderTransportDocumentFormData {
  id: string;
}

export const reverseOrderDeliverySchema = z.object({
  returnLocationId: z.uuid('Location is required'),
});
export type ReverseOrderDeliveryFormData = z.infer<typeof reverseOrderDeliverySchema>;

export interface ReverseOrderDeliveryVars extends ReverseOrderDeliveryFormData {
  id: string;
  deliveryId: string;
}

// One place a stock item can be picked from
export interface OrderPickLocation {
  quantId: string;
  locationName: string;
  // The location's full path, e.g. "Main Store › Rack A › Shelf 2"
  locationPath: string | null;
  lotNumber: string | null;
  expiryDate: string | null;
  // On hand less reserved, in the item's stock unit
  availableQuantity: number;
  // The units free to pick here, for an item tracked by serial number; empty otherwise
  serials: { id: string; serialNumber: string }[];
}

// One stock item an order line needs, from its bill of materials
export interface OrderPickComponent {
  inventoryItemId: string;
  name: string;
  sku: string | null;
  // Null when the bill's unit has no conversion to the item's stock unit
  requiredQuantity: number | null;
  uomSymbol: string | null;
  // Grams per stock unit
  weight: number | null;
  locations: OrderPickLocation[];
}

// One pick of an order: stock set aside for it at one place. Once packed, the place is where the stock waits to go
export interface OrderPick {
  allocationId: string;
  inventoryItemId: string;
  name: string;
  sku: string | null;
  // In the item's stock unit
  quantity: number;
  uomSymbol: string | null;
  quantId: string;
  locationName: string;
  locationPath: string | null;
  lotNumber: string | null;
  expiryDate: string | null;
  // The exact unit to pick, for an item tracked by serial number
  serialId: string | null;
  serialNumber: string | null;
  // Null while the stock is still on the shelf, held for the order
  packedAt: string | null;
  // Null until the stock has left the store and is taken out of stock
  issuedAt: string | null;
  // When whoever packs checked the picked stock against this pick; null until then
  verifiedAt: string | null;
  packedQuantity: number;
  zoneName: string | null;
  zoneSortOrder: number | null;
  locationSortOrder: number;
}

export interface OrderPickLine {
  itemId: string;
  name: string;
  code: string | null;
  quantity: number;
  // How many of the ordered quantity have stock set aside
  allocatedQuantity: number;
  // Where to pick the line's stock from
  picks: OrderPick[];
  // Empty when the line's variant has no bill of materials
  components: OrderPickComponent[];
}

// Packaging material held for the order, with the other places its item can be taken from
export interface OrderPackaging extends OrderPick {
  locations: OrderPickLocation[];
}

export interface OrderPackageItem {
  id: string;
  allocationId: string;
  orderItemId: string;
  name: string;
  sku: string | null;
  lotNumber: string | null;
  serialNumber: string | null;
  quantity: number;
  uomSymbol: string | null;
}

export interface OrderPackageMaterial {
  id: string;
  inventoryItemId: string;
  name: string;
  sku: string | null;
  quantity: number;
  uomSymbol: string | null;
  allowDecimal: boolean;
  fromType: boolean;
  sourceLocationId: string | null;
  sourceLocationName: string | null;
}

export interface OrderPackage {
  id: string;
  sequence: number;
  label: string;
  packagingTypeId: string | null;
  packagingTypeName: string | null;
  length: number | null;
  width: number | null;
  height: number | null;
  weightGrams: number | null;
  volumetricWeightGrams: number | null;
  chargedWeightGrams: number | null;
  sealedAt: string | null;
  // The shipping area the package waits in for its courier, set at Complete Packing
  shippingLocationId: string | null;
  shippingLocationName: string | null;
  items: OrderPackageItem[];
  materials: OrderPackageMaterial[];
}

export interface OrderPickList {
  orderId: string;
  lines: OrderPickLine[];
  // The packaging material the order goes out in, added by whoever packs
  packaging: OrderPackaging[];
  packages: OrderPackage[];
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

// The other stock a pick can move to. `target` names a quant, with the unit after a colon for a serial-tracked item
// What becomes of stock an order gives up: back on the shelf, or written off as damaged
export const PICK_OUTCOME_OPTIONS = [
  { value: 'AVAILABLE', label: 'Back to available' },
  { value: 'DAMAGED', label: 'Damaged' },
];
const pickOutcomeSchema = z.enum(['AVAILABLE', 'DAMAGED']);
const pickNoteSchema = z.string().trim().max(500, 'Keep the note under 500 characters');

export const changeOrderPickSchema = z.object({
  target: z.string().min(1, 'Choose where to pick from'),
  // What becomes of the stock picked before
  outcome: pickOutcomeSchema,
  note: pickNoteSchema,
});

export type ChangeOrderPickFormData = z.infer<typeof changeOrderPickSchema>;

export interface ChangeOrderPickPayload {
  quantId: string;
  serialId?: string;
  damaged?: boolean;
  note?: string;
}

export function toChangeOrderPickPayload(data: ChangeOrderPickFormData): ChangeOrderPickPayload {
  const [quantId, serialId] = data.target.split(':');
  return {
    quantId,
    ...(serialId && { serialId }),
    ...(data.outcome === 'DAMAGED' && { damaged: true, ...(data.note && { note: data.note }) }),
  };
}

export type ShippingAreaMode = 'ONE' | 'EACH';

export const SHIPPING_AREA_MODE_OPTIONS: { value: ShippingAreaMode; label: string }[] = [
  { value: 'ONE', label: 'All in one shipping area' },
  { value: 'EACH', label: 'Each package in its own area' },
];

export interface OrderPackageLocation {
  packageId: string;
  shippingLocationId: string;
}

// The end of an order's packing. Each unverified pick goes back to stock unless it is marked damaged; an order that
// is shipped names the shipping location it waits in for its courier, one for all its packages or one per package
export const completeOrderPackingSchema = z
  .object({
    shipped: z.boolean(),
    areaMode: z.enum(['ONE', 'EACH']),
    shippingLocationId: z.string(),
    packageLocations: z.array(z.object({ packageId: z.string(), shippingLocationId: z.string() })),
    picks: z.array(z.object({ allocationId: z.string(), outcome: pickOutcomeSchema, note: pickNoteSchema })),
  })
  .superRefine((data, ctx) => {
    if (!data.shipped) return;
    if (data.areaMode === 'ONE') {
      if (data.shippingLocationId === '') {
        ctx.addIssue({ code: 'custom', path: ['shippingLocationId'], message: 'Choose a shipping location' });
      }
      return;
    }
    data.packageLocations.forEach((row, index) => {
      if (row.shippingLocationId === '') {
        ctx.addIssue({
          code: 'custom',
          path: ['packageLocations', index, 'shippingLocationId'],
          message: 'Choose a shipping location',
        });
      }
    });
  });

export type CompleteOrderPackingFormData = z.infer<typeof completeOrderPackingSchema>;

export interface DamagedOrderPick {
  allocationId: string;
  note?: string;
}

export function toDamagedOrderPicks(data: CompleteOrderPackingFormData): DamagedOrderPick[] {
  return data.picks
    .filter((pick) => pick.outcome === 'DAMAGED')
    .map((pick) => ({ allocationId: pick.allocationId, ...(pick.note && { note: pick.note }) }));
}

// The picks still on the shelf that whoever packs has not checked, each with the order line it belongs to
export function unverifiedOrderPicks(lines: OrderPickLine[]): { line: OrderPickLine; pick: OrderPick }[] {
  return lines.flatMap((line) =>
    line.picks.filter((pick) => !pick.packedAt && !pick.issuedAt && !pick.verifiedAt).map((pick) => ({ line, pick })),
  );
}

// The serial number typed off a unit, for a store that packs without a scanner
export const verifyOrderPickSchema = z.object({
  code: z.string().trim().min(1, 'Enter the serial number').max(100),
});

export type VerifyOrderPickFormData = z.infer<typeof verifyOrderPickSchema>;

// A pick is verified by the code read off its stock, or by naming it
export interface VerifyOrderPickPayload {
  code?: string;
  allocationId?: string;
  packageId?: string;
  quantity?: number;
}

export interface CreateOrderPackagePayload {
  packagingTypeId?: string | null;
}

export interface CreateOrderPackageVars extends CreateOrderPackagePayload {
  id: string;
}

export interface OrderPackageVars {
  id: string;
  packageId: string;
}

export interface SealOrderPackagePayload {
  weightGrams: number;
  length?: number;
  width?: number;
  height?: number;
}

export interface SealOrderPackageVars extends OrderPackageVars, SealOrderPackagePayload {}

export interface DeleteOrderPackagePayload {
  restockLocationId: string | null;
}

export interface DeleteOrderPackageVars extends OrderPackageVars, DeleteOrderPackagePayload {}

export interface AddOrderPackageMaterialPayload {
  inventoryItemId: string;
  quantity: number;
}

export interface AddOrderPackageMaterialVars extends OrderPackageVars, AddOrderPackageMaterialPayload {}

export interface PackageMaterialCandidateRow {
  inventoryItemId: string;
  name: string;
  sku: string | null;
  uomSymbol: string | null;
  allowDecimal: boolean;
  freeStock: number;
  inPackage: number;
}

export type PackageMaterialCandidatesTableResponse = TableResponse<PackageMaterialCandidateRow>;

export interface OrderNotPackedRow {
  allocationId: string;
  orderItemId: string;
  lineName: string;
  inventoryItemId: string;
  name: string;
  sku: string | null;
  uomSymbol: string | null;
  locationName: string;
  locationPath: string | null;
  zoneName: string | null;
  lotNumber: string | null;
  serialId: string | null;
  serialNumber: string | null;
  // In the item's stock unit
  quantity: number;
  packedQuantity: number;
  leftQuantity: number;
}

export type OrderNotPackedTableResponse = TableResponse<OrderNotPackedRow>;

export interface AddOrderPackageMaterialsPayload {
  items: AddOrderPackageMaterialPayload[];
}

export interface AddOrderPackageMaterialsVars extends OrderPackageVars, AddOrderPackageMaterialsPayload {}

export interface OrderPackageMaterialVars extends OrderPackageVars {
  materialId: string;
}

export interface UpdateOrderPackageMaterialPayload {
  quantity: number;
  restockLocationId?: string | null;
}

export interface UpdateOrderPackageMaterialVars extends OrderPackageMaterialVars, UpdateOrderPackageMaterialPayload {}

export interface RemoveOrderPackageMaterialPayload {
  restockLocationId: string | null;
}

export interface RemoveOrderPackageMaterialVars extends OrderPackageMaterialVars, RemoveOrderPackageMaterialPayload {}

export type RestockParams = { restockLocationId: string } | { wasted: true };

export interface MaterialReturn {
  materialId: string;
  restockLocationId: string | null;
}

export interface UnpackOrderPackageItemVars extends OrderPackageVars {
  packageItemId: string;
}

export interface MoveOrderPackagePayload {
  shippingLocationId: string;
}

export interface MoveOrderPackageVars extends OrderPackageVars, MoveOrderPackagePayload {}

// A packed package moved to another shipping area while it waits for its courier
export const moveOrderPackageSchema = z.object({
  packageId: z.string().min(1, 'Choose a package'),
  shippingLocationId: z.string().min(1, 'Choose a shipping location'),
});

export type MoveOrderPackageFormData = z.infer<typeof moveOrderPackageSchema>;

export interface CreatedOrderPackage {
  id: string;
  label: string;
}

export interface CreatedOrderPackageMaterial {
  id: string;
}

// The picks of the order still on the shelf, and how many of them whoever packs has checked
export function orderPickProgress(lines: OrderPickLine[]): { total: number; verified: number } {
  const held = lines.flatMap((line) => line.picks);
  return { total: held.length, verified: held.filter((pick) => pick.verifiedAt).length };
}

// How much of a pick is still to go into a package, in the item's stock unit
export function orderPickLeft(pick: OrderPick): number {
  return Decimal.max(0, new Decimal(pick.quantity).minus(pick.packedQuantity)).toNumber();
}

// The picks still on the shelf that are not wholly in a package, each with the order line it belongs to
export function unpackedOrderPicks(lines: OrderPickLine[]): { line: OrderPickLine; pick: OrderPick }[] {
  return lines.flatMap((line) =>
    line.picks
      .filter((pick) => !pick.packedAt && !pick.issuedAt && orderPickLeft(pick) > 0)
      .map((pick) => ({ line, pick })),
  );
}

// How much of the order's held stock is packed into packages, against all of it
export function orderPackingProgress(lines: OrderPickLine[]): { total: number; packed: number } {
  const held = lines.flatMap((line) => line.picks);
  return {
    total: held.reduce((sum, pick) => sum.plus(pick.quantity), new Decimal(0)).toNumber(),
    packed: held.reduce((sum, pick) => sum.plus(pick.packedQuantity), new Decimal(0)).toNumber(),
  };
}

export const PackingInValues = {
  PACKAGING_TYPE: 'PACKAGING_TYPE',
  OWN_PACKAGING: 'OWN_PACKAGING',
} as const;

export type PackingIn = (typeof PackingInValues)[keyof typeof PackingInValues];

export const PACKING_IN_OPTIONS = [
  {
    value: PackingInValues.PACKAGING_TYPE,
    label: 'Packaging type',
    description: 'A box, envelope or other packaging set up under Packaging Types.',
  },
  {
    value: PackingInValues.OWN_PACKAGING,
    label: "Item's own packaging",
    description: 'Ships in its retail packaging, with no material taken. Enter the size when sealing.',
  },
];

// A new package is packed in one packaging type, or in the item's own packaging
export const newOrderPackageSchema = z
  .object({
    packingIn: z.enum([PackingInValues.PACKAGING_TYPE, PackingInValues.OWN_PACKAGING]),
    packagingTypeId: z.uuid().optional(),
  })
  .refine((data) => data.packingIn === PackingInValues.OWN_PACKAGING || !!data.packagingTypeId, {
    message: 'Packaging type is required',
    path: ['packagingTypeId'],
  });

export type NewOrderPackageFormData = z.infer<typeof newOrderPackageSchema>;

// The new package as the API takes it: no packaging type for the item's own packaging
export function toCreateOrderPackagePayload(data: NewOrderPackageFormData): CreateOrderPackagePayload {
  return {
    packagingTypeId: data.packingIn === PackingInValues.OWN_PACKAGING ? null : (data.packagingTypeId ?? null),
  };
}

const SIZE_FIELDS = [
  ['length', 'Length'],
  ['width', 'Width'],
  ['height', 'Height'],
] as const;

const packageSizeField = (label: string) =>
  zodNumericField({ nullable: true, positive: true, positiveMessage: `${label} must be more than 0` });

// A package is sealed at its weight in kg and its size in cm: a typed package needs its size, an item in its own
// packaging gives all three sizes or none
export const sealOrderPackageSchema = z
  .object({
    typed: z.boolean(),
    length: packageSizeField('Length'),
    width: packageSizeField('Width'),
    height: packageSizeField('Height'),
    weightGrams: zodNumericField({
      required: 'Weight is required',
      positive: true,
      positiveMessage: 'Weight must be more than 0',
      integer: true,
      integerMessage: 'Weight must be in whole grams',
      max: 1_000_000,
      maxMessage: 'Weight must be at most 1,000,000 g',
    }),
  })
  .superRefine((data, ctx) => {
    const given = SIZE_FIELDS.filter(([field]) => data[field] !== null).length;
    if (!data.typed && given === 0) return;
    for (const [field, label] of SIZE_FIELDS) {
      if (data[field] !== null) continue;
      ctx.addIssue({
        code: 'custom',
        path: [field],
        message: data.typed ? `${label} is required` : 'Enter all three sizes, or none',
      });
    }
  });

export type SealOrderPackageFormData = z.infer<typeof sealOrderPackageSchema>;

// The seal as the API takes it: the weight in whole grams, the size only when all three are given
export function toSealOrderPackagePayload(data: SealOrderPackageFormData): SealOrderPackagePayload {
  const { length, width, height } = data;
  return {
    weightGrams: data.weightGrams,
    ...(length !== null && width !== null && height !== null ? { length, width, height } : {}),
  };
}

// The volumetric weight of a package in grams: length × width × height in cm divided by 5000 gives kg, rounded up
export function volumetricWeightGrams(length: number | null, width: number | null, height: number | null) {
  if (!length || !width || !height) return null;
  return new Decimal(length).times(width).times(height).div(5).ceil().toNumber();
}

export const addOrderPackageMaterialSchema = z.object({
  inventoryItemId: z.uuid('Choose a packaging item'),
  quantity: zodNumericField({
    required: 'Quantity is required',
    positive: true,
    positiveMessage: 'Quantity must be more than 0',
  }),
});

export type AddOrderPackageMaterialFormData = z.infer<typeof addOrderPackageMaterialSchema>;

// What becomes of packaging material taken back out of a package: back on a storage shelf, or written off as wasted
export const MATERIAL_RETURN_OPTIONS = [
  { value: 'RESTOCK', label: 'Put back in stock' },
  { value: 'WASTED', label: 'Wasted' },
];

const materialReturnFields = {
  outcome: z.enum(['RESTOCK', 'WASTED']),
  restockLocationId: z.uuid().nullable().optional(),
};

const needsRestockLocation = (data: { outcome: 'RESTOCK' | 'WASTED'; restockLocationId?: string | null }) =>
  data.outcome === 'WASTED' || !!data.restockLocationId;

const RESTOCK_LOCATION_ISSUE = { path: ['restockLocationId'], message: 'Choose the storage location it goes back to' };

export const restockMaterialSchema = z
  .object(materialReturnFields)
  .refine(needsRestockLocation, RESTOCK_LOCATION_ISSUE);

export type RestockMaterialFormData = z.infer<typeof restockMaterialSchema>;

// The restock choice as the API takes it: a storage location, or null for material written off as wasted
export function toRestockLocationId(data: RestockMaterialFormData): string | null {
  return data.outcome === 'WASTED' ? null : (data.restockLocationId ?? null);
}

// The restock form starting at the storage location the material came from
export function restockMaterialDefaults(sourceLocationId: string | null): RestockMaterialFormData {
  return { outcome: 'RESTOCK', ...(sourceLocationId && { restockLocationId: sourceLocationId }) };
}

const materialReturnRows = z.array(
  z.object({ materialId: z.string(), ...materialReturnFields }).refine(needsRestockLocation, RESTOCK_LOCATION_ISSUE),
);

// Cancelling an order with package material says, for each material, where it goes
export const cancelOrderSchema = z.object({ materials: materialReturnRows });

export type CancelOrderFormData = z.infer<typeof cancelOrderSchema>;

export const undoOrderPickListSchema = z.object({ materials: materialReturnRows });

export type UndoOrderPickListFormData = z.infer<typeof undoOrderPickListSchema>;

export interface UndoOrderPickListPayload {
  materialReturns?: MaterialReturn[];
}

export interface UndoOrderPickListVars extends UndoOrderPickListPayload {
  id: string;
}

export const UndoPackingStockValues = {
  KEEP: 'KEEP',
  MOVE: 'MOVE',
} as const;

export type UndoPackingStock = (typeof UndoPackingStockValues)[keyof typeof UndoPackingStockValues];

export const UNDO_PACKING_STOCK_OPTIONS = [
  {
    value: UndoPackingStockValues.KEEP,
    label: 'Keep in the shipping area',
    description: 'The packed stock stays where it waits now, held for the order.',
  },
  {
    value: UndoPackingStockValues.MOVE,
    label: 'Move to a location',
    description: 'The packed stock moves to a storage location at this site and stays held for the order.',
  },
];

export const undoOrderPackingSchema = z
  .object({
    stock: z.enum([UndoPackingStockValues.KEEP, UndoPackingStockValues.MOVE]),
    locationId: z.uuid().nullable().optional(),
    clearShippingArea: z.boolean(),
  })
  .refine((data) => data.stock === UndoPackingStockValues.KEEP || !!data.locationId, {
    path: ['locationId'],
    message: 'Choose the storage location the packed stock moves to',
  });

export type UndoOrderPackingFormData = z.infer<typeof undoOrderPackingSchema>;

export interface UndoOrderPackingPayload {
  stock: UndoPackingStock;
  locationId?: string;
  clearShippingArea?: boolean;
}

export interface UndoOrderPackingVars extends UndoOrderPackingPayload {
  id: string;
}

// Builds the reopen as the API takes it: a location and the shipping area choice only for packed stock that moves
export function toUndoOrderPackingPayload(data: UndoOrderPackingFormData): UndoOrderPackingPayload {
  if (data.stock === UndoPackingStockValues.KEEP) return { stock: data.stock };
  return {
    stock: data.stock,
    ...(data.locationId && { locationId: data.locationId }),
    clearShippingArea: data.clearShippingArea,
  };
}

export function toMaterialReturns(data: CancelOrderFormData | UndoOrderPickListFormData): MaterialReturn[] {
  return data.materials.map((material) => ({
    materialId: material.materialId,
    restockLocationId: toRestockLocationId(material),
  }));
}

// Every place a line's pick can be taken from: where the line's bill of materials finds that stock item
export function orderPickLocations(line: OrderPickLine, pick: OrderPick): OrderPickLocation[] {
  return line.components.find((component) => component.inventoryItemId === pick.inventoryItemId)?.locations ?? [];
}

// Where else a pick's stock can come from, of the places its item is stored: other units of a serial-tracked item,
// or for any other item the locations with enough free stock for the whole pick
export function orderPickTargets(
  locations: OrderPickLocation[],
  pick: OrderPick,
): { value: string; location: OrderPickLocation; serialNumber: string | null }[] {
  if (pick.serialId) {
    return locations.flatMap((location) =>
      location.serials.map((serial) => ({
        value: `${location.quantId}:${serial.id}`,
        location,
        serialNumber: serial.serialNumber,
      })),
    );
  }
  return locations
    .filter((location) => location.quantId !== pick.quantId && location.availableQuantity >= pick.quantity)
    .map((location) => ({ value: location.quantId, location, serialNumber: null }));
}

// The courier's side of the order's shipment status: the same words, less the order's own Not shipped
export type ShipmentStatus =
  | 'PICKUP_PENDING'
  | 'IN_TRANSIT'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'DELIVERY_FAILED'
  | 'RETURNING'
  | 'RETURNED'
  | 'CANCELLED'
  | 'LOST';

// Who hands over or receives a parcel, and where
export interface ShipmentAddress {
  name: string;
  phone: string;
  address: Address;
}

export interface ShipmentEvent {
  id: string;
  status: ShipmentStatus;
  providerStatus: string;
  providerStatusText: string | null;
  remarks: string | null;
  location: string | null;
  occurredAt: string;
  packageSequence: number | null;
}

export interface ShipmentPackage {
  id: string;
  packageId: string;
  sequence: number;
  awbNumber: string | null;
  weightGrams: number;
  lengthCm: number | null;
  widthCm: number | null;
  heightCm: number | null;
  chargedWeightGrams: number;
  status: ShipmentStatus;
  statusAt: string | null;
}

export interface OrderShipment {
  id: string;
  accountId: string;
  providerCode: string;
  mode: 'TEST' | 'LIVE';
  status: ShipmentStatus;
  awbNumber: string | null;
  clientOrderId: string | null;
  paymentMode: 'PREPAID' | 'COD';
  // Minor units
  codAmount: string;
  weightGrams: number;
  pickupAddress: ShipmentAddress;
  deliveryAddress: ShipmentAddress;
  labelUrl: string | null;
  trackingUrl: string | null;
  // What the courier said when the parcel was booked, e.g. about its pickup request
  remarks: string | null;
  expectedDeliveryAt: string | null;
  charge: CurrencyValue | null;
  chargeTax: CurrencyValue | null;
  bookedAt: string | null;
  pickedUpAt: string | null;
  deliveredAt: string | null;
  cancelledAt: string | null;
  lastCourierUpdateAt: string | null;
  createdAt: string;
  // Oldest first
  events: ShipmentEvent[];
  packages: ShipmentPackage[];
}

export interface OrderCourierOption {
  accountId: string;
  providerCode: string;
  label: string;
  mode: 'TEST' | 'LIVE';
  // The courier's logos as uploaded to the provider catalog in Vritti Cloud; null when none is on file
  logoLightUrl: string | null;
  logoDarkUrl: string | null;
}

export interface OrderShipping {
  couriers: OrderCourierOption[];
  // The site, once its address is complete
  pickupAddress: ShipmentAddress | null;
  // What the site's address still lacks, e.g. ['postal code']
  pickupMissing: string[];
  // Newest first
  shipments: OrderShipment[];
}

export type CourierPricingBasis = 'PER_PACKAGE' | 'TOTAL_WEIGHT';

export interface OrderCourierEstimateLine {
  packageId: string | null;
  sequence: number | null;
  chargedWeightGrams: number;
  amount: number | null;
}

// One courier's price for carrying the order's packages: a price, or why there is none
export interface OrderCourierEstimate {
  accountId: string;
  status: 'ESTIMATED' | 'NOT_SERVICEABLE' | 'UNAVAILABLE';
  // The charge with its tax, in minor units
  amount: number | null;
  taxAmount: number | null;
  currencyCode: CurrencyCode;
  pricingBasis: CourierPricingBasis;
  volumetricDivisor: number;
  packageCount: number;
  chargedWeightGrams: number;
  bookingKind: 'SINGLE' | 'MULTI_PACKAGE';
  bookable: boolean;
  notBookableReason: string | null;
  lines: OrderCourierEstimateLine[];
}

export interface OrderEstimatePackage {
  id: string;
  sequence: number;
  weightGrams: number;
  lengthCm: number | null;
  widthCm: number | null;
  heightCm: number | null;
}

export interface OrderShippingEstimates {
  // The site's postal code and the order's shipment postal code; null while one is missing, and then nothing is priced
  pickupPostalCode: string | null;
  deliveryPostalCode: string | null;
  paymentMode: 'COD' | 'PREPAID';
  packages: OrderEstimatePackage[];
  unsealedCount: number;
  estimates: OrderCourierEstimate[];
}

export interface OrderShipmentTrackingPackage {
  packageId: string | null;
  sequence: number;
  awbNumber: string | null;
  status: ShipmentStatus;
  events: ShipmentEvent[];
}

export interface OrderShipmentTracking {
  shipmentId: string;
  live: boolean;
  checkedAt: string;
  status: ShipmentStatus;
  expectedDeliveryAt: string | null;
  pickedUpAt: string | null;
  deliveredAt: string | null;
  lastCourierUpdateAt: string | null;
  packages: OrderShipmentTrackingPackage[];
}

export interface OrderShipmentLabel {
  packageId: string | null;
  sequence: number;
  awbNumber: string;
  url: string;
}

export interface OrderShipmentRef {
  id: string;
  shipmentId: string;
}

export interface OrderShipmentLabelFileRef extends OrderShipmentRef {
  sequence: number;
}

// The orders whose labels print together, in this order
export interface OrderLabelsFileVars {
  orderIds: string[];
}

export interface OrderShipmentLabels {
  labels: OrderShipmentLabel[];
}

// A shipment that was called off leaves the order free to book again
export function isLiveShipment(shipment: OrderShipment): boolean {
  return shipment.status !== 'CANCELLED';
}

export const ShipmentProviderValues = {
  SHADOWFAX: 'shadowfax',
  DELHIVERY: 'delhivery',
} as const;

export const ShipmentPickupTypeValues = {
  SELLER: 'SELLER',
  WAREHOUSE: 'WAREHOUSE',
} as const;
export type ShipmentPickupType = (typeof ShipmentPickupTypeValues)[keyof typeof ShipmentPickupTypeValues];

export const ShipmentReturnTypeValues = {
  SELLER: 'SELLER',
  ORIGIN: 'ORIGIN',
} as const;
export type ShipmentReturnType = (typeof ShipmentReturnTypeValues)[keyof typeof ShipmentReturnTypeValues];

export const SHIPMENT_PICKUP_TYPE_OPTIONS = [
  {
    value: ShipmentPickupTypeValues.SELLER,
    label: 'Seller',
    description: 'A rider collects the parcel from the store',
  },
  {
    value: ShipmentPickupTypeValues.WAREHOUSE,
    label: 'Warehouse',
    description: 'The parcel is handed over at a warehouse',
  },
];

export const SHIPMENT_RETURN_TYPE_OPTIONS = [
  {
    value: ShipmentReturnTypeValues.SELLER,
    label: 'Seller',
    description: 'An undelivered parcel comes back to the pickup address',
  },
  {
    value: ShipmentReturnTypeValues.ORIGIN,
    label: 'Origin',
    description: 'An undelivered parcel goes back to your warehouse',
  },
];

// The parts of an address a courier needs beyond those its country requires
const COURIER_PARTS = ['city', 'region', 'postalCode'] as const;

// True when the order has no address a courier can use, or no phone, so the booking asks for them
export function needsDeliveryAddress(order: Pick<OrderDetail, 'shipmentAddress' | 'customerPhone'>): boolean {
  const address = order.shipmentAddress;
  return !address || COURIER_PARTS.some((part) => !address[part]) || !order.customerPhone;
}

// The phone and address a courier delivers to, asked only when the order has none a courier can use
function courierDeliveryAddressSchema(askAddress: boolean) {
  if (!askAddress) return z.undefined();
  return z
    .object({ phone: z.string().trim().min(1, 'Phone is required'), address: zodAddressField() })
    .superRefine((data, ctx) => {
      for (const part of COURIER_PARTS) {
        if (!data.address[part])
          ctx.addIssue({ code: 'custom', path: ['address', part], message: 'Required by the courier' });
      }
    });
}

// What Shadowfax is booked with beyond the packages: who hands the parcel over and where an undelivered one goes back
export function buildShadowfaxShipmentSchema(askAddress: boolean) {
  return z.object({
    pickupType: z.enum(ShipmentPickupTypeValues, 'Choose a pickup type'),
    returnType: z.enum(ShipmentReturnTypeValues, 'Choose a return type'),
    deliveryAddress: courierDeliveryAddressSchema(askAddress),
  });
}

export type ShadowfaxShipmentFormValues = z.input<ReturnType<typeof buildShadowfaxShipmentSchema>>;
export type ShadowfaxShipmentFormData = z.output<ReturnType<typeof buildShadowfaxShipmentSchema>>;

// What Delhivery is booked with beyond the packages: when it should collect, and an email for a site it does not know yet
export function buildDelhiveryShipmentSchema(askAddress: boolean) {
  return z.object({
    pickupAt: z
      .string()
      .nullable()
      .transform((value, ctx) => {
        if (value && !Number.isNaN(Date.parse(value))) return value;
        ctx.addIssue({ code: 'custom', message: 'Pickup date and time are required' });
        return z.NEVER;
      }),
    pickupEmail: z.union([z.literal(''), z.email('Enter a valid email')]),
    deliveryAddress: courierDeliveryAddressSchema(askAddress),
  });
}

export type DelhiveryShipmentFormValues = z.input<ReturnType<typeof buildDelhiveryShipmentSchema>>;
export type DelhiveryShipmentFormData = z.output<ReturnType<typeof buildDelhiveryShipmentSchema>>;

interface OrderShipmentPayload {
  accountId: string;
  deliveryAddress?: { phone: string; address: Address };
}

export interface ShadowfaxShipmentPayload extends OrderShipmentPayload {
  pickupType: ShipmentPickupType;
  returnType: ShipmentReturnType;
}

export interface DelhiveryShipmentPayload extends OrderShipmentPayload {
  pickupDate: string;
  pickupTime: string;
  pickupEmail?: string;
}

export type CreateOrderShipmentVars = { id: string } & (
  | { provider: typeof ShipmentProviderValues.SHADOWFAX; data: ShadowfaxShipmentPayload }
  | { provider: typeof ShipmentProviderValues.DELHIVERY; data: DelhiveryShipmentPayload }
);

// Reads a moment as the day and time on the site's clock, which the couriers take a pickup in; the browser's clock when
// the workspace has no timezone
function siteClock(instant: string, timeZone: string | null): { pickupDate: string; pickupTime: string } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    ...(timeZone ? { timeZone } : {}),
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(instant));
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((entry) => entry.type === type)?.value;
  return {
    pickupDate: `${part('year')}-${part('month')}-${part('day')}`,
    pickupTime: `${part('hour')}:${part('minute')}`,
  };
}

// The Shadowfax booking form as the API takes it; a warehouse pickup always returns to the origin
export function toShadowfaxShipmentPayload(
  accountId: string,
  data: ShadowfaxShipmentFormData,
): ShadowfaxShipmentPayload {
  return {
    accountId,
    ...(data.deliveryAddress ? { deliveryAddress: data.deliveryAddress } : {}),
    pickupType: data.pickupType,
    returnType:
      data.pickupType === ShipmentPickupTypeValues.WAREHOUSE ? ShipmentReturnTypeValues.ORIGIN : data.returnType,
  };
}

// The Delhivery booking form as the API takes it, the pickup moment read on the site's clock
export function toDelhiveryShipmentPayload(
  accountId: string,
  data: DelhiveryShipmentFormData,
  timeZone: string | null,
): DelhiveryShipmentPayload {
  return {
    accountId,
    ...(data.deliveryAddress ? { deliveryAddress: data.deliveryAddress } : {}),
    ...siteClock(data.pickupAt, timeZone),
    ...(data.pickupEmail ? { pickupEmail: data.pickupEmail } : {}),
  };
}
