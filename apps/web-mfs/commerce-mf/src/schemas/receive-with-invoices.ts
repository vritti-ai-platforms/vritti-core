import type { CurrencyCode, CurrencyValue } from '@vritti/quantum-ui/currency';
import Decimal from '@vritti/quantum-ui/decimal';
import { z, zodCurrencyCode, zodCurrencyField, zodNumericField } from '@vritti/quantum-ui/zod';
import type { ExchangeRatio } from '@/utils/exchangeRatio';
import { type BatchSize, type BatchUnit, batchSizeField, type ContentPrice } from './batch-size';
import { exchangeRateField } from './exchange-rate';
import { type PurchaseRef, requireForeignRate } from './purchases';
import type { SupplierBillingHold } from './supplier-billing';

export const ReceiveWithInvoiceStatusValues = {
  DRAFT: 'DRAFT',
  POSTED: 'POSTED',
} as const;
export type ReceiveWithInvoiceStatus =
  (typeof ReceiveWithInvoiceStatusValues)[keyof typeof ReceiveWithInvoiceStatusValues];

interface ReceiveWithInvoiceOpenLineBase {
  // Whether the goods arrive with no order: the line is a released allocation
  receivedWithoutOrder: boolean;
  inventoryItemId: string;
  inventoryItemName: string;
  isLotTracked: boolean;
  uomId: string;
  uomSymbol: string;
  primaryUomSymbol: string;
  orderedQty: number;
  receivedQty: number;
  openQty: number;
  unitPrice: CurrencyValue;
  contentPrice: ContentPrice | null;
  isPriced: boolean;
  orderBlockedReason: string | null;
}

// What an invoice may receive: a released allocation bought without an order, ordered behind the invoice, or a line of a
// confirmed PO invoiced with the goods
export type ReceiveWithInvoiceOpenLine = ReceiveWithInvoiceOpenLineBase &
  (
    | {
        allocationId: string;
        purchaseOrderItemId: null;
        purchaseOrderId: null;
        poNumber: null;
        purchaseId: string;
        purchaseNumber: string;
      }
    | {
        allocationId: null;
        purchaseOrderItemId: string;
        purchaseOrderId: string;
        poNumber: string;
        purchaseId: null;
        purchaseNumber: null;
      }
  );

// The id a line picks its open line by: the allocation, or else the PO line
export function receiveWithInvoiceSourceId(open: ReceiveWithInvoiceOpenLine): string {
  return open.allocationId ?? open.purchaseOrderItemId;
}

// The purchase or PO an open line comes from, as its lines name it
export function receiveWithInvoiceSourceLabel(open: ReceiveWithInvoiceOpenLine): string {
  return open.purchaseNumber ?? open.poNumber;
}

export interface ReceiveWithInvoiceLinePayload {
  allocationId?: string;
  purchaseOrderItemId?: string;
  quantity: number;
  freeQty: number;
  unitPrice: CurrencyValue;
  // Whether the unit price is for what the goods hold
  pricedByContent: boolean;
  size?: BatchSize;
  discountAmount?: CurrencyValue;
  taxAmount?: CurrencyValue;
  lotNumber?: string;
  expiryDate?: string;
  manufacturingDate?: string;
  mrp?: CurrencyValue;
  locationId?: string;
}

export interface ReceiveWithInvoicePayload {
  siteId?: string;
  purchasingOrganizationId: string;
  supplierId: string;
  documentNumber: string;
  documentDate: string;
  taxDate?: string;
  currencyCode: CurrencyCode;
  exchangeRate?: ExchangeRatio;
  receivedDate: string;
  defaultLocationId: string;
  supplierDeliveryNoteNumber?: string;
  notes?: string;
  lines: ReceiveWithInvoiceLinePayload[];
}

export interface ReceiveWithInvoiceLine {
  allocationId: string | null;
  purchaseOrderItemId: string;
  inventoryItemId: string;
  inventoryItemName: string;
  uomSymbol: string;
  isLotTracked: boolean;
  purchaseId: string | null;
  purchaseNumber: string | null;
  quantity: number;
  freeQty: number;
  unitPrice: CurrencyValue;
  // For a price of what the goods hold: that price, and how much of it the line is charged for
  contentPrice: ContentPrice | null;
  contentQty: number | null;
  // What the batch was measured at, for an item with a unit whose size varies by batch
  size: BatchSize | null;
  discountAmount: CurrencyValue;
  taxAmount: CurrencyValue;
  lotNumber: string | null;
  expiryDate: string | null;
  manufacturingDate: string | null;
  mrp: CurrencyValue;
  locationId: string | null;
}

export interface ReceiveWithInvoiceDetail {
  supplierBillingId: string;
  siteId: string;
  purchasingOrganizationId: string | null;
  status: ReceiveWithInvoiceStatus;
  supplierId: string;
  supplierName: string;
  documentNumber: string;
  documentDate: string;
  taxDate: string | null;
  currencyCode: CurrencyCode;
  exchangeRate: ExchangeRatio | null;
  receivedDate: string;
  defaultLocationId: string;
  supplierDeliveryNoteNumber: string | null;
  notes: string | null;
  lines: ReceiveWithInvoiceLine[];
  purchases: PurchaseRef[];
  goodsReceipts: { id: string; grNumber: string }[];
  holds: SupplierBillingHold[];
}

export interface ReceiveWithInvoiceOpenLinesParams {
  supplierId: string;
  siteId?: string;
  excludeInvoiceId?: string;
}

export interface ReceiveWithInvoiceOpenLinesQuery {
  supplierId?: string;
  siteId?: string;
  excludeInvoiceId?: string;
}

export interface CreatedReceiveWithInvoice {
  supplierBillingId: string;
}

export interface UpdateReceiveWithInvoiceVars {
  invoiceId: string;
  data: ReceiveWithInvoicePayload;
}

const requiredMoney = (message: string) =>
  zodCurrencyField({ required: message }).pipe(z.object({ currency: zodCurrencyCode(), value: z.string() }));

const receiveWithInvoiceLineShape = {
  // The open line picked: an allocation's id, or a PO line's
  sourceId: z.uuid('Item is required'),
  allocationId: z.uuid().optional(),
  purchaseOrderItemId: z.uuid().optional(),
  quantity: zodNumericField({ required: 'Quantity is required', positive: true, nonZero: true, decimals: 3 }),
  freeQty: zodNumericField({ required: 'Free quantity is required', min: 0, decimals: 3 }),
  unitPrice: requiredMoney('Unit price is required'),
  pricedByContent: z.boolean(),
  // For a price of what the goods hold: the unit it is measured in and how much of it the line has, kept to total it
  contentUomSymbol: z.string().optional(),
  contentQty: z.number().optional(),
  size: z.custom<BatchSize>().optional(),
  discountAmount: zodCurrencyField({ optional: true }),
  taxAmount: zodCurrencyField({ optional: true }),
  lotNumber: z.string().trim().max(100, 'Batch must be at most 100 characters'),
  expiryDate: z.string().nullish(),
  manufacturingDate: z.string().nullish(),
  mrp: zodCurrencyField({ optional: true }),
  locationId: z.uuid().optional(),
};

// `findBatchUnit` is the picked item's unit whose size varies by batch, so its batch is measured. `findOpenLine`
// resolves the picked open line, so the quantity stays within what is left to receive of it and a
// lot-tracked item gets its batch and expiry, and its MRP where the user may set one
export function buildReceiveWithInvoiceLineSchema({
  findOpenLine,
  findBatchUnit,
  mrpRequired,
}: {
  findOpenLine: (sourceId: string) => ReceiveWithInvoiceOpenLine | undefined;
  findBatchUnit: () => BatchUnit | null | undefined;
  mrpRequired: boolean;
}) {
  return z.object(receiveWithInvoiceLineShape).superRefine((line, ctx) => {
    const openLine = findOpenLine(line.sourceId);
    if (!openLine) return;
    if (new Decimal(line.quantity).gt(openLine.openQty)) {
      ctx.addIssue({
        code: 'custom',
        path: ['quantity'],
        message: `Cannot exceed what is left to receive (${openLine.openQty}).`,
      });
    }
    for (const issue of batchSizeField(findBatchUnit()).safeParse(line.size).error?.issues ?? []) {
      ctx.addIssue({
        code: 'custom',
        path: issue.path.length ? ['size', ...issue.path] : ['size', 'uomQty'],
        message: issue.message,
      });
    }
    if (!openLine.isLotTracked) return;
    if (!line.lotNumber) {
      ctx.addIssue({ code: 'custom', path: ['lotNumber'], message: 'Batch is required for a batch-tracked item' });
    }
    if (!line.expiryDate) {
      ctx.addIssue({ code: 'custom', path: ['expiryDate'], message: 'Expiry is required for a batch-tracked item' });
    }
    if (mrpRequired && !line.mrp?.value) {
      ctx.addIssue({ code: 'custom', path: ['mrp'], message: 'MRP is required for a batch-tracked item' });
    }
    if (line.manufacturingDate && line.expiryDate && line.manufacturingDate > line.expiryDate) {
      ctx.addIssue({ code: 'custom', path: ['manufacturingDate'], message: 'Cannot be after the expiry date' });
    }
  });
}

export type ReceiveWithInvoiceLineFormValues = z.input<ReturnType<typeof buildReceiveWithInvoiceLineSchema>>;
export type ReceiveWithInvoiceLineFormData = z.output<ReturnType<typeof buildReceiveWithInvoiceLineSchema>>;

// The supplier invoice header with its lines; the exchange rate is asked only for a currency other than the legal entity's
export function buildReceiveWithInvoiceSchema({ leCurrencyCode }: { leCurrencyCode: CurrencyCode }) {
  return z
    .object({
      purchasingOrganizationId: z.uuid('Purchasing org is required'),
      supplierId: z.uuid('Supplier is required'),
      documentNumber: z
        .string({ error: 'Invoice number is required' })
        .trim()
        .min(1, 'Invoice number is required')
        .max(100, 'Invoice number must be at most 100 characters'),
      documentDate: z.string({ error: 'Invoice date is required' }).min(1, 'Invoice date is required'),
      taxDate: z.string({ error: 'Tax date is required' }).min(1, 'Tax date is required'),
      currencyCode: zodCurrencyCode('Currency is required'),
      exchangeRate: exchangeRateField().optional(),
      receivedDate: z.string({ error: 'Received date is required' }).min(1, 'Received date is required'),
      defaultLocationId: z.uuid('Default location is required'),
      supplierDeliveryNoteNumber: z.string().trim().max(100, 'At most 100 characters'),
      notes: z.string().trim().max(1000, 'Notes must be at most 1000 characters'),
      lines: z.array(z.object(receiveWithInvoiceLineShape)).min(1, 'Add at least one line'),
    })
    .superRefine((data, ctx) => requireForeignRate(data, ctx, leCurrencyCode));
}

export type ReceiveWithInvoiceFormValues = z.input<ReturnType<typeof buildReceiveWithInvoiceSchema>>;
export type ReceiveWithInvoiceFormData = z.output<ReturnType<typeof buildReceiveWithInvoiceSchema>>;
