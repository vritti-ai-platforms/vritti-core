import type { BadgeProps } from '@vritti/quantum-ui/Badge';
import type { CurrencyCode, CurrencyValue } from '@vritti/quantum-ui/currency';
import Decimal from '@vritti/quantum-ui/decimal';
import type { DisplayQuantity } from '@vritti/quantum-ui/format';
import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z, zodCurrencyCode, zodCurrencyField, zodNumericField } from '@vritti/quantum-ui/zod';
import type { ContentPrice } from '@/schemas/batch-size';
import type { ExchangeRatio } from '@/utils/exchangeRatio';
import type { DeliveryCostCategory } from './delivery-costs';
import { exchangeRateField } from './exchange-rate';
import { IMPORT_COST_CATEGORY_LABELS } from './import-consignments';
import type { PurchaseRef } from './purchases';

export const SupplierBillingDocumentTypeValues = {
  INVOICE: 'INVOICE',
  CREDIT_NOTE: 'CREDIT_NOTE',
  DEBIT_NOTE: 'DEBIT_NOTE',
  DOWN_PAYMENT_REQUEST: 'DOWN_PAYMENT_REQUEST',
} as const;
export type SupplierBillingDocumentType =
  (typeof SupplierBillingDocumentTypeValues)[keyof typeof SupplierBillingDocumentTypeValues];

export const SUPPLIER_BILLING_DOCUMENT_TYPE_LABELS: Record<SupplierBillingDocumentType, string> = {
  INVOICE: 'Invoice',
  CREDIT_NOTE: 'Credit Note',
  DEBIT_NOTE: 'Debit Note',
  DOWN_PAYMENT_REQUEST: 'Down Payment Request',
};

export const SupplierBillingStatusValues = {
  DRAFT: 'DRAFT',
  POSTED: 'POSTED',
  CANCELLED: 'CANCELLED',
} as const;
export type SupplierBillingStatus = (typeof SupplierBillingStatusValues)[keyof typeof SupplierBillingStatusValues];

export const SUPPLIER_BILLING_STATUS_LABELS: Record<SupplierBillingStatus, string> = {
  DRAFT: 'Draft',
  POSTED: 'Posted',
  CANCELLED: 'Cancelled',
};

export const SupplierBillingSourceValues = {
  ENTERED: 'ENTERED',
  SELF_INVOICED: 'SELF_INVOICED',
  INTERCOMPANY: 'INTERCOMPANY',
} as const;
export type SupplierBillingSource = (typeof SupplierBillingSourceValues)[keyof typeof SupplierBillingSourceValues];

export const SUPPLIER_BILLING_SOURCE_LABELS: Record<SupplierBillingSource, string> = {
  ENTERED: 'Entered',
  SELF_INVOICED: 'Self-invoiced',
  INTERCOMPANY: 'Intercompany',
};

const FOLLOWS_INVOICE_TIP = 'It credits what is refused on its invoice and follows it; change the lines there';

type BlockableDocument = { source: SupplierBillingSource; documentType: SupplierBillingDocumentType };

// Why an invoice's header and lines can't be changed: cancelled, made with another of our companies' customer invoice, or
// a credit note that follows its invoice
export function editBlockedTip(invoice: BlockableDocument): string {
  if (invoice.source === SupplierBillingSourceValues.INTERCOMPANY) {
    return 'It was made with the customer invoice of a stock transfer from another of our companies, which corrects it';
  }
  if (invoice.documentType === SupplierBillingDocumentTypeValues.CREDIT_NOTE) return FOLLOWS_INVOICE_TIP;
  return 'A cancelled invoice cannot be changed';
}

// Why an invoice can't be cancelled
export function cancelBlockedTip(invoice: BlockableDocument): string {
  if (invoice.source === SupplierBillingSourceValues.INTERCOMPANY) {
    return 'It was made with the customer invoice of a stock transfer from another of our companies; a credit note or a reversed issue there corrects it';
  }
  if (invoice.documentType === SupplierBillingDocumentTypeValues.CREDIT_NOTE) return FOLLOWS_INVOICE_TIP;
  return 'A self-invoice draft is the only bill of its receipts — correct its lines and post it';
}

export type SupplierBillingPaymentStatus = 'UNPAID' | 'PARTIAL' | 'PAID';

export const supplierBillingPaymentStatusConfig: Record<
  SupplierBillingPaymentStatus,
  { label: string; variant: BadgeProps['variant'] }
> = {
  UNPAID: { label: 'Unpaid', variant: 'outline' },
  PARTIAL: { label: 'Partially Paid', variant: 'warning' },
  PAID: { label: 'Paid', variant: 'success' },
};

export type SupplierBillingLineType = 'ITEM' | 'CHARGE' | 'DELIVERY_COST' | 'IMPORT_COST' | 'DUTY_REIMBURSEMENT';

export const SUPPLIER_BILLING_LINE_TYPE_LABELS: Record<SupplierBillingLineType, string> = {
  ITEM: 'Item',
  CHARGE: 'Charge',
  DELIVERY_COST: 'Delivery Cost',
  IMPORT_COST: 'Import Cost',
  DUTY_REIMBURSEMENT: 'Import Duty',
};

export type SupplierBillingHoldCode =
  | 'PRICE_DIFFERS'
  | 'INVOICED_MORE_THAN_ORDERED'
  | 'FREE_SHORT'
  | 'RATE_DIFFERS'
  | 'SHORT_EXPIRY'
  | 'QTY_NOT_RECEIVED'
  | 'QTY_NOT_RELEASED'
  | 'MRP_DIFFERS';

export const SUPPLIER_BILLING_HOLD_LABELS: Record<SupplierBillingHoldCode, string> = {
  PRICE_DIFFERS: 'Price differs',
  INVOICED_MORE_THAN_ORDERED: 'Invoiced over ordered',
  FREE_SHORT: 'Free goods short',
  RATE_DIFFERS: 'Rate differs',
  SHORT_EXPIRY: 'Short expiry',
  QTY_NOT_RECEIVED: 'Not yet received',
  QTY_NOT_RELEASED: 'Not yet released',
  MRP_DIFFERS: 'MRP differs',
};

export const SupplierBillingHoldStatusValues = {
  OPEN: 'OPEN',
  RELEASED: 'RELEASED',
  RESOLVED: 'RESOLVED',
} as const;
export type SupplierBillingHoldStatus =
  (typeof SupplierBillingHoldStatusValues)[keyof typeof SupplierBillingHoldStatusValues];

export const supplierBillingHoldStatusConfig: Record<
  SupplierBillingHoldStatus,
  { label: string; variant: BadgeProps['variant'] }
> = {
  OPEN: { label: 'Open', variant: 'warning' },
  RELEASED: { label: 'Released', variant: 'secondary' },
  RESOLVED: { label: 'Resolved', variant: 'success' },
};

const currencyCodeField = zodCurrencyCode('Currency is required');

const invoiceHeaderFields = {
  documentNumber: z
    .string({ error: 'Invoice number is required' })
    .min(1, 'Invoice number is required')
    .max(100, 'Invoice number must be at most 100 characters'),
  documentDate: z.string({ error: 'Invoice date is required' }).min(1, 'Invoice date is required'),
  taxDate: z.string({ error: 'Tax date is required' }).min(1, 'Tax date is required'),
  notes: z.string().max(1000, 'Notes must be at most 1000 characters'),
};

// `requiresSite` adds the site picker of a legal entity entering an invoice for one of its sites; the exchange rate is
// asked only for a currency other than the legal entity's
export function buildCreateSupplierBillingSchema({
  requiresSite,
  leCurrencyCode,
}: {
  requiresSite: boolean;
  leCurrencyCode: CurrencyCode;
}) {
  return z
    .object({
      purchasingOrganizationId: z.uuid('Purchasing org is required'),
      supplierId: z.uuid('Supplier is required'),
      siteId: requiresSite ? z.uuid('Site is required') : z.uuid().optional(),
      currencyCode: currencyCodeField,
      exchangeRate: exchangeRateField().optional(),
      ...invoiceHeaderFields,
    })
    .superRefine((data, ctx) => {
      if (data.currencyCode === leCurrencyCode || data.exchangeRate != null) return;
      ctx.addIssue({ code: 'custom', path: ['exchangeRate'], message: 'Exchange rate is required' });
    });
}

export type CreateSupplierBillingFormData = z.infer<ReturnType<typeof buildCreateSupplierBillingSchema>>;

// The header an invoice is edited with; the exchange rate is asked only when the invoice is in a foreign currency
export function buildEditSupplierBillingSchema({ foreignCurrency }: { foreignCurrency: boolean }) {
  return z.object({
    ...invoiceHeaderFields,
    exchangeRate: foreignCurrency ? exchangeRateField() : zodNumericField({ positive: true }).optional(),
  });
}

export type EditSupplierBillingFormData = z.infer<ReturnType<typeof buildEditSupplierBillingSchema>>;

const lineAmountFields = {
  discountAmount: zodCurrencyField({ optional: true }),
  taxAmount: zodCurrencyField({ optional: true }),
  description: z.string().max(200, 'Description must be at most 200 characters'),
};

// A received batch is its receipt lot, or the receipt item itself when the item has no lots
export function invoiceableGoodsReceiptKey(receipt: {
  goodsReceiptItemId: string | null;
  goodsReceiptLotId: string | null;
}): string | undefined {
  return receipt.goodsReceiptLotId ?? receipt.goodsReceiptItemId ?? undefined;
}

// The key an order line billed before its goods come is picked by
export function awaitingOrderLineKey(purchaseOrderItemId: string): string {
  return `order:${purchaseOrderItemId}`;
}

// A received batch is picked by `receiptKey`, which fills the order line, receipt item and lot it stands for; an order
// line whose goods are still to come has neither. More than was received may be billed, except of a batch priced by its
// content, which `findReceipt` resolves
export function buildSupplierBillingItemLineSchema(
  findReceipt: (receiptKey: string) => InvoiceableGoodsReceipt | undefined,
) {
  return z
    .object({
      receiptKey: z.string({ error: 'Pick what is billed' }).min(1, 'Pick what is billed'),
      purchaseOrderItemId: z.uuid('Pick what is billed'),
      goodsReceiptItemId: z.uuid().nullish(),
      goodsReceiptLotId: z.uuid().nullish(),
      invoicedQty: zodNumericField({
        required: 'Invoiced quantity is required',
        positive: true,
        nonZero: true,
        decimals: 3,
      }),
      freeQty: zodNumericField({ required: 'Free quantity is required', min: 0, decimals: 3 }),
      unitPrice: zodCurrencyField({ required: 'Unit price is required', positive: true }),
      ...lineAmountFields,
    })
    .superRefine((data, ctx) => {
      const receipt = findReceipt(data.receiptKey);
      if (!receipt?.contentPrice || !new Decimal(data.invoicedQty).plus(data.freeQty).gt(receipt.openQty)) return;
      ctx.addIssue({
        code: 'custom',
        path: ['invoicedQty'],
        message: `Only ${receipt.openQty} was received, and it is billed by what it holds.`,
      });
    });
}

export type SupplierBillingItemLineFormData = z.infer<ReturnType<typeof buildSupplierBillingItemLineSchema>>;

export const supplierBillingChargeLineSchema = z.object({
  unitPrice: zodCurrencyField({ required: 'Amount is required', positive: true }),
  ...lineAmountFields,
});

export type SupplierBillingChargeLineFormData = z.infer<typeof supplierBillingChargeLineSchema>;

// A line settling freight, insurance or customs a goods receipt took: which one, for how much of the quantity still
// open, and the amount invoiced for it
export function buildSupplierBillingDeliveryCostLineSchema(openQuantityOf: (receiptId: string) => number | undefined) {
  return z
    .object({
      deliveryCostReceiptId: z.uuid('Delivery cost is required'),
      invoicedQty: zodNumericField({ required: 'Quantity is required', positive: true, decimals: 3 }),
      unitPrice: zodCurrencyField({ required: 'Amount is required', positive: true }),
      ...lineAmountFields,
    })
    .superRefine((data, ctx) => {
      const open = openQuantityOf(data.deliveryCostReceiptId);
      if (open === undefined || data.invoicedQty <= open) return;
      ctx.addIssue({
        code: 'custom',
        path: ['invoicedQty'],
        message: `Only ${open} left to settle.`,
      });
    });
}

export type SupplierBillingDeliveryCostLineFormData = z.infer<
  ReturnType<typeof buildSupplierBillingDeliveryCostLineSchema>
>;

// A line charging a cost of an import or asking back duty, picked by `cost:<id>` or `duty:<id>`
export const supplierBillingImportLineSchema = z.object({
  importCharge: z.string({ error: 'Pick a cost or duty' }).min(1, 'Pick a cost or duty'),
  unitPrice: zodCurrencyField({ required: 'Amount is required', positive: true }),
  ...lineAmountFields,
});

export type SupplierBillingImportLineFormData = z.infer<typeof supplierBillingImportLineSchema>;

export const releaseSupplierBillingHoldSchema = z.object({
  reason: z
    .string({ error: 'Reason is required' })
    .trim()
    .min(1, 'Reason is required')
    .max(1000, 'Reason must be at most 1000 characters'),
});

export type ReleaseSupplierBillingHoldFormData = z.infer<typeof releaseSupplierBillingHoldSchema>;

export interface SupplierBillingHold {
  id: string;
  supplierBillingId: string;
  supplierBillingLineId: string | null;
  code: SupplierBillingHoldCode;
  detail: string;
  blocksPayment: boolean;
  status: SupplierBillingHoldStatus;
  releasedBy: string | null;
  releasedAt: string | null;
  releaseReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SupplierBillingLine {
  id: string;
  supplierBillingId: string;
  lineType: SupplierBillingLineType;
  purchaseOrderItemId: string | null;
  purchaseOrderId: string | null;
  poNumber: string | null;
  goodsReceiptItemId: string | null;
  goodsReceiptId: string | null;
  grNumber: string | null;
  goodsReceiptLotId: string | null;
  // Whether it bills goods that are not received yet, and whether we refused to pay for them
  isAwaitingGoods: boolean;
  isRefused: boolean;
  // What a delivery cost line settles of what a goods receipt took, and whether it is freight, insurance or customs
  deliveryCostReceiptId: string | null;
  deliveryCostCategory: DeliveryCostCategory | null;
  // The cost or duty of an import an import line charges
  importConsignmentCostId: string | null;
  customsDeclarationId: string | null;
  importConsignmentId: string | null;
  importConsignmentNumber: string | null;
  declarationNumber: string | null;
  lotNumber: string | null;
  expiryDate: string | null;
  mrp: CurrencyValue;
  inventoryItemId: string | null;
  inventoryItemName: string | null;
  uomId: string | null;
  uomSymbol: string | null;
  primaryUomSymbol: string | null;
  invoicedQty: number | null;
  freeQty: number | null;
  invoicedPrimaryQty: number | null;
  freePrimaryQty: number | null;
  description: string | null;
  unitPrice: CurrencyValue;
  // For a price of what the goods hold: that price, and how much of it the line is charged for
  contentPrice: ContentPrice | null;
  contentQty: number | null;
  discountAmount: CurrencyValue;
  taxAmount: CurrencyValue;
  lineTotal: CurrencyValue;
  varianceAmount: CurrencyValue;
  holds: SupplierBillingHold[];
}

// How many rows each tab of a supplier invoice's detail page lists
export interface SupplierBillingCounts {
  lineCount: number;
  holdCount: number;
}

export interface SupplierBilling {
  id: string;
  legalEntityId: string;
  siteId: string;
  siteName: string;
  siteCode: string;
  supplierId: string;
  supplierName: string;
  poNumbers: string[];
  purchases: PurchaseRef[];
  isReceiveWithInvoice: boolean;
  documentType: SupplierBillingDocumentType;
  correctsBillingId: string | null;
  settlesBillingId: string | null;
  purchaseOrderId: string | null;
  documentNumber: string;
  documentDate: string;
  taxDate: string;
  source: SupplierBillingSource;
  customerBillingId: string | null;
  currencyCode: CurrencyCode;
  exchangeRate: ExchangeRatio;
  paymentTermId: string;
  paymentTermName: string | null;
  dueDate: string;
  status: SupplierBillingStatus;
  paymentStatus: SupplierBillingPaymentStatus;
  subtotal: CurrencyValue;
  discountAmount: CurrencyValue;
  taxAmount: CurrencyValue;
  totalAmount: CurrencyValue;
  openHoldCount: number;
  lineCount: number;
  notes: string | null;
  postedAt: string | null;
  isPayable: boolean;
  canEdit: boolean;
  canPost: boolean;
  canCancel: boolean;
  canDelete: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SupplierBillingDetail extends SupplierBilling {
  lines: SupplierBillingLine[];
  holds: SupplierBillingHold[];
  // What it bills of goods not received that we refused, and its total less that
  refusedAmount: CurrencyValue;
  payableAmount: CurrencyValue;
}

export interface InvoiceableGoodsReceipt {
  goodsReceiptId: string;
  grNumber: string;
  receivedDate: string;
  goodsReceiptItemId: string;
  goodsReceiptLotId: string | null;
  lotNumber: string | null;
  expiryDate: string | null;
  mrp: CurrencyValue;
  purchaseOrderId: string;
  poNumber: string;
  purchaseOrderItemId: string;
  inventoryItemId: string;
  inventoryItemName: string;
  uomId: string;
  uomSymbol: string;
  primaryUomSymbol: string;
  poUnitPrice: CurrencyValue;
  contentPrice: ContentPrice | null;
  poExchangeRate: ExchangeRatio;
  acceptedPrimaryQty: number;
  invoicedPrimaryQty: number;
  openPrimaryQty: number;
  openQty: number;
  display: Record<'acceptedPrimaryQty' | 'invoicedPrimaryQty' | 'openPrimaryQty', DisplayQuantity | null>;
}

// An order line that can be billed before its goods come, with what no invoice bills of it yet
export interface InvoiceableOrderLine {
  purchaseOrderItemId: string;
  purchaseOrderId: string;
  poNumber: string;
  inventoryItemId: string;
  inventoryItemName: string;
  uomId: string;
  uomSymbol: string;
  primaryUomSymbol: string;
  poUnitPrice: CurrencyValue;
  openPrimaryQty: number;
  openQty: number;
}

export interface InvoiceableGoodsReceiptsParams {
  purchaseOrderId?: string;
  excludeLineId?: string;
}

export type SupplierBillingTableResponse = TableResponse<SupplierBilling>;

export type SupplierBillingRef = Pick<SupplierBilling, 'id' | 'supplierId' | 'siteId'>;

export interface CreateSupplierBillingPayload {
  purchasingOrganizationId: string;
  supplierId: string;
  siteId?: string;
  documentNumber: string;
  documentDate: string;
  taxDate: string;
  currencyCode: CurrencyCode;
  exchangeRate?: ExchangeRatio;
  notes: string | null;
}

export interface UpdateSupplierBillingPayload {
  documentNumber: string;
  documentDate: string;
  taxDate?: string;
  exchangeRate?: ExchangeRatio;
  notes: string | null;
}

interface SupplierBillingLineAmounts {
  unitPrice: CurrencyValue;
  discountAmount?: CurrencyValue;
  taxAmount?: CurrencyValue;
  description?: string;
}

export interface SupplierBillingItemLinePayload extends SupplierBillingLineAmounts {
  lineType: 'ITEM';
  purchaseOrderItemId: string;
  // None for goods billed before they come
  goodsReceiptItemId: string | null;
  goodsReceiptLotId: string | null;
  invoicedQty: number;
  freeQty: number;
  // Whether the unit price is for what the goods hold
  pricedByContent: boolean;
}

export interface SupplierBillingChargeLinePayload extends SupplierBillingLineAmounts {
  lineType: 'CHARGE';
}

export interface SupplierBillingDeliveryCostLinePayload extends SupplierBillingLineAmounts {
  lineType: 'DELIVERY_COST';
  deliveryCostReceiptId: string;
  invoicedQty: number;
}

export type SupplierBillingImportLinePayload = SupplierBillingLineAmounts &
  (
    | { lineType: 'IMPORT_COST'; importConsignmentCostId: string }
    | { lineType: 'DUTY_REIMBURSEMENT'; customsDeclarationId: string }
  );

export type SupplierBillingLinePayload =
  | SupplierBillingItemLinePayload
  | SupplierBillingChargeLinePayload
  | SupplierBillingDeliveryCostLinePayload
  | SupplierBillingImportLinePayload;

// What of imports an invoice can charge: costs its supplier bills and duty it paid customs for us
export interface InvoiceableImports {
  costs: {
    importConsignmentCostId: string;
    consignmentId: string;
    consignmentNumber: string;
    category: DeliveryCostCategory;
    description: string | null;
    amount: CurrencyValue;
  }[];
  duties: {
    customsDeclarationId: string;
    declarationNumber: string;
    consignmentId: string;
    consignmentNumber: string;
    assessedAmount: CurrencyValue;
    openAmount: CurrencyValue;
  }[];
}

export interface UpdateSupplierBillingVars {
  invoice: SupplierBillingRef;
  data: UpdateSupplierBillingPayload;
}

export interface AddSupplierBillingLineVars {
  invoice: SupplierBillingRef;
  data: SupplierBillingLinePayload;
}

export interface UpdateSupplierBillingLineVars {
  invoice: SupplierBillingRef;
  lineId: string;
  data: SupplierBillingLinePayload;
}

export interface RefuseSupplierBillingLineVars {
  invoice: SupplierBillingRef;
  lineId: string;
  isRefused: boolean;
}

export interface RemoveSupplierBillingLineVars {
  invoice: SupplierBillingRef;
  lineId: string;
}

export interface ReleaseSupplierBillingHoldVars {
  invoice: SupplierBillingRef;
  holdId: string;
  reason: string;
}

export const sendSupplierBillingEmailSchema = z.object({
  email: z.email('Enter a valid email address').or(z.literal('')),
});

export type SendSupplierBillingEmailFormData = z.infer<typeof sendSupplierBillingEmailSchema>;

export interface SendSupplierBillingEmailVars {
  invoice: SupplierBillingRef;
  email: string;
}

// What a line of a supplier invoice is called: its item, or for a charge — a delivery cost the order did not expect —
// what was written beside it; for an import's cost or duty, which import it is on
export function supplierBillingLineLabel(
  line: Pick<
    SupplierBillingLine,
    'inventoryItemName' | 'description' | 'deliveryCostCategory' | 'importConsignmentNumber' | 'declarationNumber'
  >,
): string {
  if (line.declarationNumber) return `Duty of ${line.importConsignmentNumber} · ${line.declarationNumber}`;
  if (line.deliveryCostCategory) {
    const forWhat = line.importConsignmentNumber === null ? line.inventoryItemName : line.importConsignmentNumber;
    return `${IMPORT_COST_CATEGORY_LABELS[line.deliveryCostCategory]} · ${forWhat}`;
  }
  if (line.inventoryItemName) return line.inventoryItemName;
  return line.description ? line.description : 'Delivery cost';
}
