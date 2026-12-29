import type { Address } from '@vritti/quantum-ui/address';
import type { BadgeProps } from '@vritti/quantum-ui/Badge';
import type { CurrencyCode, CurrencyValue } from '@vritti/quantum-ui/currency';
import type { DisplayQuantity } from '@vritti/quantum-ui/format';
import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z, zodCurrencyCode, zodCurrencyField, zodNumericField } from '@vritti/quantum-ui/zod';
import type { ContentPrice } from '@/schemas/batch-size';
import type { GoodsReceiptItemFlagCode, GoodsReceiptStatus } from '@/schemas/goods-receipts';
import { type OrderContactPayload, orderContactShape } from '@/schemas/order-contacts';
import type { OrderItemPriceData } from '@/schemas/orders';
import {
  type DeliveryAndInvoiceControls,
  deliveryAndInvoiceFields,
  type PurchaseConfirmation,
  PurchaseConfirmationValues,
  type PurchaseInvoicing,
  PurchaseInvoicingValues,
  type PurchaseLineControls,
  type PurchaseOrdering,
} from '@/schemas/purchase-controls';
import type { LinePriceSource, PurchaseRef } from '@/schemas/purchases';
import type { SupplierBillingHoldCode, SupplierBillingStatus } from '@/schemas/supplier-billing';
import type { LastOrderRef } from '@/schemas/suppliers';
import type { ExchangeRatio } from '@/utils/exchangeRatio';
import { exchangeRateField } from './exchange-rate';

export const PurchaseOrderStatusValues = {
  PENDING_APPROVAL: 'PENDING_APPROVAL',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  DRAFT: 'DRAFT',
  SENT: 'SENT',
  CONFIRMED: 'CONFIRMED',
  DELIVERY_COMPLETED: 'DELIVERY_COMPLETED',
  CANCELLED: 'CANCELLED',
} as const;
export type PurchaseOrderStatus = (typeof PurchaseOrderStatusValues)[keyof typeof PurchaseOrderStatusValues];

export type PurchaseOrderReceiptStatus = 'NOT_RECEIVED' | 'PARTIAL' | 'RECEIVED';

export type PurchaseOrderBillingStatus = 'NOTHING_TO_INVOICE' | 'TO_INVOICE' | 'PARTIAL' | 'INVOICED';

export type ManualPurchaseOrderStatus = Extract<PurchaseOrderStatus, 'CONFIRMED' | 'CANCELLED'>;

export const purchaseOrderStatusConfig: Record<
  PurchaseOrderStatus,
  { label: string; variant: 'secondary' | 'outline' | 'destructive' | 'success' | 'warning' }
> = {
  PENDING_APPROVAL: { label: 'Pending Approval', variant: 'warning' },
  APPROVED: { label: 'Approved', variant: 'success' },
  REJECTED: { label: 'Rejected', variant: 'destructive' },
  DRAFT: { label: 'Draft', variant: 'outline' },
  SENT: { label: 'Sent', variant: 'secondary' },
  CONFIRMED: { label: 'Confirmed', variant: 'success' },
  DELIVERY_COMPLETED: { label: 'Delivery completed', variant: 'secondary' },
  CANCELLED: { label: 'Cancelled', variant: 'destructive' },
};

export const purchaseOrderReceiptStatusConfig: Record<
  PurchaseOrderReceiptStatus,
  { label: string; variant: BadgeProps['variant'] }
> = {
  NOT_RECEIVED: { label: 'Not Received', variant: 'outline' },
  PARTIAL: { label: 'Partially Received', variant: 'warning' },
  RECEIVED: { label: 'Received', variant: 'success' },
};

export const purchaseOrderBillingStatusConfig: Record<
  PurchaseOrderBillingStatus,
  { label: string; variant: BadgeProps['variant'] }
> = {
  NOTHING_TO_INVOICE: { label: 'Nothing to Invoice', variant: 'outline' },
  TO_INVOICE: { label: 'To Invoice', variant: 'warning' },
  PARTIAL: { label: 'Partially Invoiced', variant: 'warning' },
  INVOICED: { label: 'Invoiced', variant: 'success' },
};

export const nextPurchaseOrderStatusAction: Partial<
  Record<PurchaseOrderStatus, { label: string; status: ManualPurchaseOrderStatus }>
> = {
  SENT: { label: 'Confirm Purchase Order', status: 'CONFIRMED' },
};

// How many rows each tab of a purchase order's detail page lists
export interface PurchaseOrderCounts {
  itemCount: number;
  inboundDeliveryCount: number;
  goodsReceiptCount: number;
  invoiceCount: number;
}

// What adding a line to a purchase order returns
export interface CreatedPurchaseOrderItem {
  id: string;
}

export interface PurchaseOrderData {
  ordering: PurchaseOrdering;
  id: string;
  legalEntityId: string;
  siteId: string;
  purchasingOrganizationId: string | null;
  siteName?: string;
  siteCode?: string;
  supplierId: string;
  supplierName: string;
  // The supplier's company (or person) whose people, emails, phones and addresses its orders can go to
  supplierPartyId: string;
  // The site of ours the supplier is, which confirming the PO places an order at; null for an outside supplier
  supplyingSiteId: string | null;
  // Whether a supplier invoice follows; never for a PO between sites of ours under one tax registration
  invoiceExpected: boolean;
  // Whom and where the order goes to, copied from the supplier's terms when it was raised
  orderContactName: string | null;
  orderEmail: string | null;
  orderPhone: string | null;
  orderAddress: Address | null;
  poNumber: string;
  status: PurchaseOrderStatus;
  receiptStatus: PurchaseOrderReceiptStatus;
  invoiceStatus: PurchaseOrderBillingStatus;
  // Null on a PO to one of our sites, which has no term
  paymentTermId: string | null;
  purchases: PurchaseRef[];
  currencyCode: CurrencyCode;
  exchangeRate: ExchangeRatio;
  // Whether its goods receipts take that rate; else each takes the rate on the day it arrives
  exchangeRateFixed: boolean;
  conversionRates: Partial<Record<CurrencyCode, ExchangeRatio>>;
  orderDate: string;
  taxDate: string;
  latestExpectedDeliveryDate: string | null;
  notes: string | null;
  totalAmount: CurrencyValue;
  hasPostedGoodsReceipt: boolean;
  approvalEnabled: boolean;
  qualityCheckEnabled: boolean;
  sendRequestedBy: string | null;
  sendRequestedAt: string | null;
  approvedBy: string | null;
  approvedAt: string | null;
  rejectionReason: string | null;
  rejectedBy: string | null;
  rejectedAt: string | null;
  createdAt: string;
  updatedAt: string;
  isCallersGroup: boolean;
}

export interface PurchaseOrderDetail extends PurchaseOrderData {
  approvalThreshold: CurrencyValue;
  canApprove: boolean;
  canReject: boolean;
  canAddItemMrps: boolean;
  sendRequestedByName: string | null;
  approvedByName: string | null;
  rejectedByName: string | null;
}

export interface PurchaseOrderItemData extends PurchaseLineControls, DeliveryAndInvoiceControls {
  // Whether nothing more is expected of the line, though late goods can be received, and whether no more invoices are
  deliveryCompleted: boolean;
  finalInvoice: boolean;
  id: string;
  purchaseOrderId: string;
  inventoryItemId: string;
  inventoryItemName: string;
  supplierItemCode: string | null;
  supplierItemName: string | null;
  expectedDeliveryDate: string;
  neededBy: string | null;
  earliestDeliveryDate: string;
  missesNeededBy: boolean;
  inboundDeliveryNumbers: string[];
  inboundDeliveryIds: string[];
  inboundDeliveryDates: string[];
  taxDate: string;
  isTaxDateOverridden: boolean;
  isTaxDateLocked: boolean;
  purchasingBlockedReason: string | null;
  uomId: string;
  orderUomSymbol: string;
  orderUomDecimals: number;
  mrpId: string | null;
  mrp: CurrencyValue | null;
  uomQty: number;
  expectedFreeQty: number;
  receivedQty: number;
  primaryUomQty: number;
  expectedFreePrimaryQty: number;
  receivedPrimaryQty: number;
  rejectedPrimaryQty: number;
  invoicedPrimaryQty: number;
  returnedPrimaryQty: number;
  cancelledPrimaryQty: number;
  duePrimaryQty: number;
  openToReceivePrimaryQty: number;
  openToInvoicePrimaryQty: number;
  primaryUomSymbol: string;
  currencyCode: CurrencyCode;
  unitPrice: CurrencyValue;
  isEstimatedPrice: boolean;
  // The steps of the supplying company's pricing scheme that priced the line, for everything the order takes of its
  // item; null when no catalog priced it
  priceSteps: OrderItemPriceData[] | null;
  // Where the unit price came from; null when the line carries none or it was not recorded
  priceSource: LinePriceSource | null;
  primaryUomUnitPrice: CurrencyValue;
  totalPrice: CurrencyValue;
  sourceUnitPrice: CurrencyValue | null;
  // Set for a price of the content; the unit price is then what it comes to at the usual content
  contentPrice: ContentPrice | null;
  sourceContentUnitPrice: CurrencyValue | null;
  schemeBuyQty: number | null;
  schemeFreeQty: number | null;
  hasScheme: boolean;
  display: Record<
    | 'primaryUomQty'
    | 'expectedFreePrimaryQty'
    | 'receivedPrimaryQty'
    | 'rejectedPrimaryQty'
    | 'invoicedPrimaryQty'
    | 'returnedPrimaryQty'
    | 'cancelledPrimaryQty'
    | 'duePrimaryQty'
    | 'openToReceivePrimaryQty'
    | 'openToInvoicePrimaryQty',
    DisplayQuantity | null
  >;
}

export type PurchaseOrderSelectSource = 'id' | 'poNumber';

export type PurchaseOrderSelectSort = 'poNumber' | 'newest';

export interface PurchaseOrderSelectFields {
  currencyCode: CurrencyCode;
  exchangeRate: ExchangeRatio;
}

export type PurchaseOrderItemSelectSource = 'id' | 'name' | 'tracking' | 'categoryId';

export type PurchaseOrderItemSelectSort = 'name' | 'sku';

export interface PurchaseOrderItemSelectFields {
  inventoryItemId: string;
  uomId: string;
  symbol: string;
  unitPrice: string;
  currencyCode: CurrencyCode;
  orderedQty: string;
  primaryUomQty: string;
  freePrimaryQty: string;
  receivedPrimaryQty: string;
  invoicedPrimaryQty: string;
  cancelledPrimaryQty: string;
  uomSymbol: string;
  decimals: number;
}

export type PurchaseOrdersTableResponse = TableResponse<PurchaseOrderRow>;
export type PurchaseOrderItemsTableResponse = TableResponse<PurchaseOrderItemData>;

interface PurchaseOrderProblemBase {
  detail: string;
  blocksPayment: boolean;
  documentId: string;
  documentNumber: string;
  lotNumber: string | null;
}

export const PurchaseOrderProblemSourceValues = {
  GOODS_RECEIPT: 'GOODS_RECEIPT',
  SUPPLIER_BILLING: 'SUPPLIER_BILLING',
} as const;
export type PurchaseOrderProblemSource =
  (typeof PurchaseOrderProblemSourceValues)[keyof typeof PurchaseOrderProblemSourceValues];

export interface PurchaseOrderReceivingProblem extends PurchaseOrderProblemBase {
  source: typeof PurchaseOrderProblemSourceValues.GOODS_RECEIPT;
  code: GoodsReceiptItemFlagCode;
  holdId: null;
  documentStatus: GoodsReceiptStatus;
}

export interface PurchaseOrderInvoicingProblem extends PurchaseOrderProblemBase {
  source: typeof PurchaseOrderProblemSourceValues.SUPPLIER_BILLING;
  code: SupplierBillingHoldCode;
  holdId: string;
  documentStatus: Exclude<SupplierBillingStatus, 'CANCELLED'>;
}

export type PurchaseOrderProblem = PurchaseOrderReceivingProblem | PurchaseOrderInvoicingProblem;

export interface PurchaseOrderLineProblems {
  purchaseOrderItemId: string;
  problems: PurchaseOrderProblem[];
}

export interface PurchaseOrderProblemsResponse {
  summary: { total: number; receiving: number; invoicing: number };
  lines: PurchaseOrderLineProblems[];
}

export const PurchaseOrderSupplyCostKindValues = { PRICED: 'PRICED', COST: 'COST', NOT_SHOWN: 'NOT_SHOWN' } as const;

export interface PurchaseOrderLineCost {
  purchaseOrderItemId: string;
  // Null while the supplying site has not valued the item
  cost: { unitCost: CurrencyValue; totalCost: CurrencyValue } | null;
}

// What an order's goods cost the site of ours that supplies them when no invoice follows, that the order's own prices
// stand, or that the cost is not shown to the workspace
export type PurchaseOrderSupplyCost =
  | { kind: typeof PurchaseOrderSupplyCostKindValues.PRICED }
  | { kind: typeof PurchaseOrderSupplyCostKindValues.NOT_SHOWN }
  | {
      kind: typeof PurchaseOrderSupplyCostKindValues.COST;
      lines: PurchaseOrderLineCost[];
      // Null while any line has no cost
      totalCost: CurrencyValue | null;
    };

// What a listed order comes to: its own total, or where no invoice follows the supplying site's cost, or that it is not
// shown to the workspace
export type PurchaseOrderSupplyTotal =
  | { kind: typeof PurchaseOrderSupplyCostKindValues.PRICED }
  | { kind: typeof PurchaseOrderSupplyCostKindValues.NOT_SHOWN }
  // Null while any line has no cost
  | { kind: typeof PurchaseOrderSupplyCostKindValues.COST; totalCost: CurrencyValue | null };

export interface PurchaseOrderRow extends PurchaseOrderData {
  supplyTotal: PurchaseOrderSupplyTotal;
}

export interface CreatePurchaseOrderPayload {
  // A legal entity names the purchasing org the order is raised in; a purchasing org raises its own
  purchasingOrganizationId?: string;
  supplierId: string;
  siteId?: string;
  currencyCode: CurrencyCode;
  exchangeRate: ExchangeRatio;
  orderDate: string;
  taxDate: string;
  notes?: string;
}

export interface PurchaseOrderItemRef {
  id: string;
  itemId: string;
}

// One delivery date of a PO line: the purchase allocation it orders for (null for a line added by hand) and what of the
// line's receipts and invoices fill it, earliest delivery date first, all in the item's primary unit
export interface PurchaseOrderScheduleLine {
  id: string;
  purchaseItemAllocationId: string | null;
  purchaseId: string | null;
  purchaseNumber: string | null;
  neededBy: string | null;
  deliveryDate: string;
  uomQty: number;
  primaryUomQty: number;
  cancelledPrimaryQty: number;
  duePrimaryQty: number;
  receivedPrimaryQty: number;
  invoicedPrimaryQty: number;
}

export interface PurchaseOrderScheduleLineRef extends PurchaseOrderItemRef {
  scheduleLineId: string;
}

export interface PurchaseOrderItemDefaults extends PurchaseLineControls {
  uomId: string | null;
  mrpId: string | null;
  mrp: CurrencyValue | null;
  supplierItemCode: string | null;
  minOrderQuantity: number | null;
  // The step the supplier sells the unit in; null for any quantity
  orderMultiple: number | null;
  unitPrice: CurrencyValue | null;
  contentPrice: ContentPrice | null;
  // The order the unit price is read from when the supplier's item has no price in force; null otherwise
  unitPriceLastOrder: LastOrderRef | null;
  schemeBuyQty: number | null;
  schemeFreeQty: number | null;
  expectedDeliveryDate: string;
}

export interface AddPurchaseOrderItemPayload {
  id: string;
  inventoryItemId: string;
  uomId: string;
  mrpId?: string | null;
  mrp?: CurrencyValue;
  uomQty: number;
  // Left out on an order to one of our own sites, whose lines the supplying company's catalog prices
  unitPrice?: CurrencyValue;
  pricedByContent?: boolean;
  isEstimatedPrice: boolean;
  // Left out on an order to one of our own sites, which follows neither
  confirmation?: PurchaseConfirmation;
  invoicing?: PurchaseInvoicing;
  conversionRate?: ExchangeRatio;
  schemeBuyQty?: number;
  schemeFreeQty?: number;
  hasScheme: boolean;
  expectedDeliveryDate?: string;
}

export interface UpdatePurchaseOrderItemPayload extends PurchaseOrderItemRef {
  uomQty?: number;
  mrpId?: string | null;
  mrp?: CurrencyValue;
  unitPrice?: CurrencyValue;
  pricedByContent?: boolean;
  isEstimatedPrice: boolean;
  // Left out on an order to one of our own sites, which follows neither
  confirmation?: PurchaseConfirmation;
  invoicing?: PurchaseInvoicing;
  schemeBuyQty?: number;
  schemeFreeQty?: number;
  hasScheme: boolean;
  expectedDeliveryDate?: string;
  taxDate?: string;
  followPoTaxDate?: boolean;
}

export interface SetPurchaseOrderItemControlsPayload extends PurchaseOrderItemRef, Partial<DeliveryAndInvoiceControls> {
  deliveryCompleted?: boolean;
  finalInvoice?: boolean;
}

// How one order line is delivered and invoiced
export const purchaseOrderItemControlsSchema = z.object({
  ...deliveryAndInvoiceFields,
  deliveryCompleted: z.boolean(),
  finalInvoice: z.boolean(),
});

export type PurchaseOrderItemControlsFormData = z.infer<typeof purchaseOrderItemControlsSchema>;

export interface UpdatePurchaseOrderNotesPayload {
  id: string;
  notes?: string | null;
}

export interface UpdatePurchaseOrderTaxDatePayload {
  id: string;
  taxDate: string;
}

export interface ChangePurchaseOrderSupplierPayload {
  id: string;
  supplierId: string;
  exchangeRate?: ExchangeRatio;
}

export interface ChangePurchaseOrderExchangeRatePayload {
  id: string;
  exchangeRate: ExchangeRatio;
  exchangeRateFixed: boolean;
}

export interface SetPurchaseOrderConversionRatePayload {
  id: string;
  currencyCode: CurrencyCode;
  rate: ExchangeRatio;
}

export interface UpdatePurchaseOrderStatusPayload {
  id: string;
  status: ManualPurchaseOrderStatus;
}

export interface RejectPurchaseOrderPayload {
  id: string;
  reason: string;
}

export interface UpdatePurchaseOrderSupplierContactPayload extends Partial<OrderContactPayload> {
  id: string;
}

export interface SendPurchaseOrderEmailPayload {
  id: string;
  email?: string | null;
}

const currencyCodeField = zodCurrencyCode('Currency is required');

const expectedDeliveryField = z
  .string({ error: 'Expected delivery is required' })
  .min(1, 'Expected delivery is required');

const taxDateField = z.string({ error: 'Tax date is required' }).min(1, 'Tax date is required');

const expectedDeliveryOnOrAfterOrderDate = {
  check: (data: { orderDate: string; expectedDeliveryDate?: string | null }) =>
    !data.orderDate || !data.expectedDeliveryDate || data.expectedDeliveryDate >= data.orderDate,
  params: { message: 'Expected delivery must be on or after the order date', path: ['expectedDeliveryDate'] },
};

// `requiresSite` adds the site picker of a legal entity raising an order for one of its sites
export function buildCreatePurchaseOrderSchema({
  requiresSite,
  requiresPurchasingOrg,
}: {
  requiresSite: boolean;
  requiresPurchasingOrg: boolean;
}) {
  return z.object({
    purchasingOrganizationId: requiresPurchasingOrg ? z.uuid('Purchasing org is required') : z.uuid().optional(),
    supplierId: z.uuid('Supplier is required'),
    siteId: requiresSite ? z.uuid('Site is required') : z.uuid().optional(),
    currencyCode: currencyCodeField,
    exchangeRate: exchangeRateField(),
    exchangeRateFixed: z.boolean(),
    orderDate: z.string({ error: 'Order date is required' }).min(1, 'Order date is required'),
    taxDate: taxDateField,
    notes: z.string(),
  });
}

export type CreatePurchaseOrderFormData = z.infer<ReturnType<typeof buildCreatePurchaseOrderSchema>>;

export const poSchemeShape = {
  schemeBuyQty: zodNumericField({ integer: true, positive: true }).optional(),
  schemeFreeQty: zodNumericField({ integer: true, positive: true }).optional(),
  hasScheme: z.boolean(),
};

// When a scheme is enabled, the buy/free ratio is required
export function enforceSchemeRatio(
  data: { hasScheme: boolean; schemeBuyQty?: number | null; schemeFreeQty?: number | null },
  ctx: z.RefinementCtx,
) {
  if (!data.hasScheme) return;
  if (data.schemeBuyQty == null) {
    ctx.addIssue({ code: 'custom', path: ['schemeBuyQty'], message: 'Buy qty is required for a scheme.' });
  }
  if (data.schemeFreeQty == null) {
    ctx.addIssue({ code: 'custom', path: ['schemeFreeQty'], message: 'Free qty is required for a scheme.' });
  }
}

// Why a line of an order to one of our own sites takes no typed price or scheme
export const OWN_SITE_PRICE_TIP =
  "The supplying site's catalog prices this line when it is saved; between sites no invoice follows for, it carries no price";

// A line's unit price: typed for an outside supplier, left to the supplying company's catalog on an order to one of
// our own sites
function unitPriceField(toOwnSite: boolean) {
  return toOwnSite ? zodCurrencyField({ optional: true }) : zodCurrencyField({ required: 'Unit price is required.' });
}

const lineControlsShape = {
  confirmation: z.enum(PurchaseConfirmationValues).optional(),
  invoicing: z.enum(PurchaseInvoicingValues).optional(),
};

// A line left without a delivery date is expected at the order date plus the item's lead time at the site
export function buildAddPurchaseOrderItemSchema({
  orderDate,
  toOwnSite,
  decimals,
}: {
  orderDate: string;
  toOwnSite: boolean;
  // The picked unit's, unknown until its option is loaded
  decimals: number | undefined;
}) {
  return z
    .object({
      inventoryItemId: z.uuid('Item is required'),
      uomId: z.uuid('Unit is required'),
      mrpId: z.uuid().nullish(),
      mrp: zodCurrencyField({ positive: true }).optional(),
      uomQty: zodNumericField({ required: 'Quantity is required', positive: true, decimals }),
      unitPrice: unitPriceField(toOwnSite),
      pricedByContent: z.boolean(),
      isEstimatedPrice: z.boolean(),
      rateCurrency: zodCurrencyCode().optional(),
      conversionRate: exchangeRateField().optional(),
      expectedDeliveryDate: z.string().nullish(),
      ...lineControlsShape,
      ...poSchemeShape,
    })
    .superRefine((data, ctx) => {
      enforceSchemeRatio(data, ctx);
      if (data.rateCurrency && data.conversionRate == null) {
        ctx.addIssue({
          code: 'custom',
          path: ['conversionRate'],
          message: `Enter how much 1 ${data.rateCurrency} is in the PO currency.`,
        });
      }
    })
    .refine(
      (data) => expectedDeliveryOnOrAfterOrderDate.check({ ...data, orderDate }),
      expectedDeliveryOnOrAfterOrderDate.params,
    );
}

export type AddPurchaseOrderItemFormData = z.infer<ReturnType<typeof buildAddPurchaseOrderItemSchema>>;

// Pass `minQty` when the line has already been received against — the ordered quantity cannot drop below it
export function buildUpdatePurchaseOrderItemSchema(options: {
  orderDate: string;
  minQty?: number;
  toOwnSite: boolean;
  decimals: number;
}) {
  const { orderDate, minQty, toOwnSite, decimals } = options;
  return z
    .object({
      uomQty: zodNumericField({
        required: 'Quantity is required',
        positive: true,
        decimals,
        ...(minQty != null && minQty > 0
          ? { min: minQty, minMessage: `Cannot be less than received quantity (${minQty}).` }
          : {}),
      }),
      unitPrice: unitPriceField(toOwnSite),
      pricedByContent: z.boolean(),
      isEstimatedPrice: z.boolean(),
      mrpId: z.uuid().nullish(),
      mrp: zodCurrencyField({ positive: true }).optional(),
      expectedDeliveryDate: expectedDeliveryField,
      followPoTaxDate: z.boolean(),
      taxDate: z.string().nullish(),
      ...lineControlsShape,
      ...poSchemeShape,
    })
    .superRefine((data, ctx) => {
      enforceSchemeRatio(data, ctx);
      if (data.followPoTaxDate || data.taxDate) return;
      ctx.addIssue({ code: 'custom', path: ['taxDate'], message: 'Tax date is required' });
    })
    .refine(
      (data) => expectedDeliveryOnOrAfterOrderDate.check({ ...data, orderDate }),
      expectedDeliveryOnOrAfterOrderDate.params,
    );
}

export type UpdatePurchaseOrderItemFormData = z.infer<ReturnType<typeof buildUpdatePurchaseOrderItemSchema>>;

export const setPurchaseOrderConversionRateSchema = z.object({
  currencyCode: currencyCodeField,
  rate: exchangeRateField('Rate is required'),
});

export type SetPurchaseOrderConversionRateFormData = z.infer<typeof setPurchaseOrderConversionRateSchema>;

export const changePurchaseOrderExchangeRateSchema = z.object({
  exchangeRate: exchangeRateField(),
  exchangeRateFixed: z.boolean(),
});

export type ChangePurchaseOrderExchangeRateFormData = z.infer<typeof changePurchaseOrderExchangeRateSchema>;

export const updatePurchaseOrderTaxDateSchema = z.object({ taxDate: taxDateField });

export type UpdatePurchaseOrderTaxDateFormData = z.infer<typeof updatePurchaseOrderTaxDateSchema>;

export const updatePurchaseOrderNotesSchema = z.object({
  notes: z.string(),
});

export type UpdatePurchaseOrderNotesFormData = z.infer<typeof updatePurchaseOrderNotesSchema>;

// Changes only what is picked: a purchase order keeps whom and where it goes to as text, so nothing starts picked
export const updatePurchaseOrderSupplierContactSchema = z
  .object(orderContactShape)
  .refine((data) => Object.values(data).some((value) => value != null), {
    message: 'Pick what to change',
    path: ['orderEmailCommunicationId'],
  });

export type UpdatePurchaseOrderSupplierContactFormData = z.infer<typeof updatePurchaseOrderSupplierContactSchema>;

// The picked records only; what is left unpicked stays as the order has it
export function toPurchaseOrderSupplierContactPayload(
  id: string,
  data: UpdatePurchaseOrderSupplierContactFormData,
): UpdatePurchaseOrderSupplierContactPayload {
  return {
    id,
    ...(data.orderPersonId ? { orderPersonId: data.orderPersonId } : {}),
    ...(data.orderEmailCommunicationId ? { orderEmailCommunicationId: data.orderEmailCommunicationId } : {}),
    ...(data.orderPhoneCommunicationId ? { orderPhoneCommunicationId: data.orderPhoneCommunicationId } : {}),
    ...(data.orderAddressId ? { orderAddressId: data.orderAddressId } : {}),
  };
}

// `rateCurrency` is set when the new supplier moves the order into a foreign currency; its rate is then required
export const changePurchaseOrderSupplierSchema = z
  .object({
    supplierId: z.uuid('Supplier is required'),
    rateCurrency: zodCurrencyCode().optional(),
    exchangeRate: exchangeRateField().optional(),
  })
  .superRefine((data, ctx) => {
    if (!data.rateCurrency || data.exchangeRate != null) return;
    ctx.addIssue({
      code: 'custom',
      path: ['exchangeRate'],
      message: `Enter how much 1 ${data.rateCurrency} is in the company's currency.`,
    });
  });

export type ChangePurchaseOrderSupplierFormData = z.infer<typeof changePurchaseOrderSupplierSchema>;

export const sendPurchaseOrderEmailSchema = z.object({
  email: z.email('Enter a valid email address').or(z.literal('')),
});

export type SendPurchaseOrderEmailFormData = z.infer<typeof sendPurchaseOrderEmailSchema>;

export const rejectPurchaseOrderSchema = z.object({
  reason: z
    .string({ error: 'Reason is required' })
    .trim()
    .min(1, 'Reason is required')
    .max(500, 'Keep the reason under 500 characters'),
});

export type RejectPurchaseOrderFormData = z.infer<typeof rejectPurchaseOrderSchema>;
