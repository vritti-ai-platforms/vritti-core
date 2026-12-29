import type { CurrencyCode, CurrencyValue } from '@vritti/quantum-ui/currency';
import type { DisplayQuantity } from '@vritti/quantum-ui/format';
import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z, zodCurrencyField, zodNumericField } from '@vritti/quantum-ui/zod';
import {
  type BatchSize,
  type BatchUnit,
  batchSizeField,
  type ContentPrice,
  numericFieldWhen,
} from '@/schemas/batch-size';
import type { InboundDeliverySource } from '@/schemas/inbound-deliveries';
import type { InventoryTracking } from '@/schemas/inventory-items';
import type { PurchaseRef } from '@/schemas/purchases';
import type { SupplierBillingStatus } from './supplier-billing';

export const GoodsReceiptStatus = {
  DRAFT: 'DRAFT',
  POSTED: 'POSTED',
} as const;

export type GoodsReceiptStatus = (typeof GoodsReceiptStatus)[keyof typeof GoodsReceiptStatus];

export const goodsReceiptStatusConfig: Record<GoodsReceiptStatus, { label: string; variant: 'outline' | 'success' }> = {
  DRAFT: { label: 'Draft', variant: 'outline' },
  POSTED: { label: 'Posted', variant: 'success' },
};

// How many rows each tab of a goods receipt's detail page lists; its breakdown and items cost both list its items
export interface GoodsReceiptCounts {
  itemCount: number;
}

// What creating a goods receipt returns: enough to open it
export interface CreatedGoodsReceipt {
  id: string;
  grNumber: string;
}

export interface GoodsReceiptData {
  id: string;
  grNumber: string;
  legalEntityId: string;
  siteId: string;
  siteName?: string;
  siteCode?: string;
  supplierId: string;
  supplierName: string;
  purchases: PurchaseRef[];
  receiveWithInvoiceInvoiceId: string | null;
  selfInvoices: { id: string; documentNumber: string; status: SupplierBillingStatus }[];
  status: GoodsReceiptStatus;
  isPostable: boolean;
  itemCount: number;
  inboundDeliveryId: string;
  deliveryNumber: string;
  deliverySource: InboundDeliverySource;
  carrier: string | null;
  trackingNumber: string | null;
  supplierDeliveryNoteNumber: string | null;
  supplierDeliveryNoteDate: string | null;
  poNumbers: string[];
  expectedDeliveryDate: string | null;
  receivedDate: string;
  notes: string | null;
  // On a receipt from another of our sites: why stock is written off and, from another of our companies, whose loss it is
  writeOffReason: string | null;
  transitLossBorneBy: TransitLossBearer | null;
  suppliedByOtherCompany: boolean;
  postedAt: string | null;
  createdAt: string;
}

export const TransitLossBearerValues = {
  SUPPLYING: 'SUPPLYING',
  RECEIVING: 'RECEIVING',
} as const;
export type TransitLossBearer = (typeof TransitLossBearerValues)[keyof typeof TransitLossBearerValues];

export const TRANSIT_LOSS_BEARER_LABELS: Record<TransitLossBearer, string> = {
  SUPPLYING: 'The supplying company',
  RECEIVING: 'Our company',
};

export const TRANSIT_LOSS_BEARER_OPTIONS = Object.entries(TRANSIT_LOSS_BEARER_LABELS).map(([value, label]) => ({
  value,
  label,
}));

export type GoodsReceiptItemFlagCode = 'OVER_RECEIVED' | 'SHORT_EXPIRY' | 'REJECTED' | 'MRP_DIFFERS';

export const goodsReceiptItemFlagLabels: Record<GoodsReceiptItemFlagCode, string> = {
  OVER_RECEIVED: 'Over-received',
  SHORT_EXPIRY: 'Short expiry',
  REJECTED: 'Rejected on arrival',
  MRP_DIFFERS: 'MRP differs',
};

// Whether a receipt completes its order line's delivery: once received within the line's limit, or as chosen
export const ReceiptDeliveryCompletionValues = {
  AUTOMATIC: 'AUTOMATIC',
  COMPLETED: 'COMPLETED',
  MORE_EXPECTED: 'MORE_EXPECTED',
} as const;
export type ReceiptDeliveryCompletion =
  (typeof ReceiptDeliveryCompletionValues)[keyof typeof ReceiptDeliveryCompletionValues];

export const RECEIPT_DELIVERY_COMPLETION_OPTIONS: { value: ReceiptDeliveryCompletion; label: string }[] = [
  { value: ReceiptDeliveryCompletionValues.AUTOMATIC, label: 'Automatic' },
  { value: ReceiptDeliveryCompletionValues.COMPLETED, label: 'Yes, nothing more is coming' },
  { value: ReceiptDeliveryCompletionValues.MORE_EXPECTED, label: 'No, more is coming' },
];

export interface GoodsReceiptItemFlag {
  code: GoodsReceiptItemFlagCode;
  detail: string;
}

export interface GoodsReceiptItemData {
  id: string;
  goodsReceiptId: string;
  purchaseOrderItemId: string;
  inboundDeliveryLineId: string;
  inventoryItemId: string;
  inventoryItemName: string;
  inventoryItemTracking: InventoryTracking;
  uomId: string;
  uomSymbol: string;
  uomDecimals: number;
  primaryUomSymbol: string;
  receivedQty: number;
  rejectedQuantity: number;
  receivedPrimaryQty: number;
  rejectedPrimaryQty: number;
  // Lost or damaged on its way from another of our sites, written off when the receipt is posted
  writtenOffQuantity: number;
  writtenOffPrimaryQty: number;
  acceptedQty: number;
  distributedQty: number;
  orderedQty: number;
  expectedFreeQty: number;
  alreadyReceivedQty: number;
  poUnitPrice: CurrencyValue;
  // For a price of what the goods hold: that price, and how much of it they hold
  contentPrice: ContentPrice | null;
  contentQty: number | null;
  orderedMrp: CurrencyValue | null;
  lotsCount: number;
  linesCount: number;
  unbalancedLinesCount: number;
  // What the receipt says of its order line's delivery, and whether it completes it as it stands
  deliveryCompletion: ReceiptDeliveryCompletion;
  completesDelivery: boolean;
  flags: GoodsReceiptItemFlag[];
  createdAt: string;
}

export interface GoodsReceiptItemCostRow {
  id: string;
  inventoryItemId: string;
  inventoryItemName: string;
  uomSymbol: string;
  primaryUomSymbol: string;
  acceptedQty: number;
  acceptedPrimaryQty: number;
  unitCost: CurrencyValue;
  value: CurrencyValue;
  display: Record<'acceptedPrimaryQty', DisplayQuantity | null>;
}

export interface GoodsReceiptItemsCostData {
  rows: GoodsReceiptItemCostRow[];
  currencyCode: CurrencyCode;
  grandTotal: CurrencyValue;
}

export interface GoodsReceiptItemQuantRow {
  quantId: string;
  locationName: string | null;
  lotNumber: string | null;
  quantity: number;
  unitCost: CurrencyValue | null;
  totalCost: CurrencyValue | null;
  quantCost: CurrencyValue | null;
  quantValue: CurrencyValue | null;
}

export interface GoodsReceiptItemQuantsData {
  rows: GoodsReceiptItemQuantRow[];
  currencyCode: CurrencyCode | null;
  grandTotal: CurrencyValue | null;
}

export interface GoodsReceiptLotData {
  id: string;
  goodsReceiptItemId: string;
  lotNumber: string;
  manufacturingDate: string | null;
  expiryDate: string;
  resolvedLotId: string | null;
  mrp: CurrencyValue | null;
  // What the batch was measured at, for an item with a unit whose size varies by batch
  size: (BatchSize & { uomId: string }) | null;
  linesCount: number;
  totalQuantity: number;
  createdAt: string;
}

export interface GoodsReceiptLineData {
  id: string;
  goodsReceiptItemId: string;
  goodsReceiptLotId: string | null;
  locationId: string;
  locationName: string | null;
  locationPath: string | null;
  lotNumber: string | null;
  manufacturingDate: string | null;
  expiryDate: string | null;
  quantity: number;
  primaryUomQty: number;
  primaryUomSymbol: string;
  // Whole pieces, for an item counted in pieces of its own weight
  pieces: number | null;
  resolvedQuantId: string | null;
  isBalanced: boolean;
  lineItemsCount: number;
  createdAt: string;
}

export interface GoodsReceiptLineTableRow extends GoodsReceiptLineData {
  display: Record<'primaryUomQty', DisplayQuantity | null>;
}

export interface GoodsReceiptLineItemData {
  id: string;
  goodsReceiptLineId: string;
  serialNumber: string;
  createdAt: string;
}

export interface GoodsReceiptTreeNode {
  id: string;
  name: string;
  kind: 'item' | 'lot' | 'line';
  balanced: boolean;
  badge: string;
  children?: GoodsReceiptTreeNode[];
}

export type GoodsReceiptsTableResponse = TableResponse<GoodsReceiptData>;
export type GoodsReceiptLinesTableResponse = TableResponse<GoodsReceiptLineTableRow>;
export type GoodsReceiptLineItemsTableResponse = TableResponse<GoodsReceiptLineItemData>;

export interface CreateGoodsReceiptFromDeliveryPayload {
  inboundDeliveryId: string;
  receivedDate: string;
  notes?: string;
}

export interface UpdateGoodsReceiptPayload {
  notes?: string | null;
  writeOffReason?: string | null;
  transitLossBorneBy?: TransitLossBearer | null;
}

export interface UpdateGoodsReceiptItemPayload {
  receivedQty?: number;
  rejectedQuantity?: number;
  writtenOffQuantity?: number;
  deliveryCompletion?: ReceiptDeliveryCompletion;
}

export interface AddGoodsReceiptLotPayload {
  lotNumber: string;
  manufacturingDate?: string | null;
  expiryDate: string;
  mrp?: CurrencyValue | null;
  size?: BatchSize;
}

export interface UpdateGoodsReceiptLotPayload {
  lotNumber?: string;
  manufacturingDate?: string | null;
  expiryDate?: string;
  mrp?: CurrencyValue | null;
  size?: BatchSize;
}

export interface AddGoodsReceiptLinePayload {
  goodsReceiptLotId?: string | null;
  locationId: string;
  quantity?: number;
  pieces?: number;
}

export interface UpdateGoodsReceiptLinePayload {
  goodsReceiptLotId?: string | null;
  locationId?: string;
  quantity?: number;
  pieces?: number;
}

export interface AddGoodsReceiptLineItemPayload {
  serialNumber: string;
}

const receivedDateField = z.string({ error: 'Received date is required' }).min(1, 'Received date is required');

export const createGoodsReceiptFromDeliverySchema = z.object({
  inboundDeliveryId: z.uuid('Inbound delivery is required'),
  receivedDate: receivedDateField,
  notes: z.string(),
});
export type CreateGoodsReceiptFromDeliveryFormData = z.infer<typeof createGoodsReceiptFromDeliverySchema>;

export const updateGoodsReceiptSchema = z.object({
  notes: z.string(),
  writeOffReason: z.string().max(500, 'Reason must be at most 500 characters'),
  transitLossBorneBy: z.enum([TransitLossBearerValues.SUPPLYING, TransitLossBearerValues.RECEIVING]).nullish(),
});
export type UpdateGoodsReceiptFormData = z.infer<typeof updateGoodsReceiptSchema>;

// Received counts paid and free goods together; the rejected part of it never reaches stock
function receivedCountsShape(decimals: number) {
  return {
    receivedQty: zodNumericField({ required: 'Received quantity is required', positive: true, decimals }),
    rejectedQuantity: zodNumericField({ required: 'Rejected quantity is required', min: 0, decimals }),
  };
}

// Rejects a rejected quantity larger than what was received
function enforceRejectedWithinReceived(data: { receivedQty: number; rejectedQuantity: number }, ctx: z.RefinementCtx) {
  if (data.rejectedQuantity <= data.receivedQty) return;
  ctx.addIssue({
    code: 'custom',
    path: ['rejectedQuantity'],
    message: 'Cannot be more than the received quantity.',
  });
}

// Quantities keep to the decimals of the item's unit. Stock from another of our sites is never rejected — what was
// lost or damaged on its way is written off instead — and a supplier's delivery writes nothing off; the form shows only
// the field that applies, the other staying at 0
export function buildUpdateGoodsReceiptItemSchema({ decimals }: { decimals: number }) {
  return z
    .object({
      ...receivedCountsShape(decimals),
      writtenOffQuantity: zodNumericField({
        required: 'Written-off quantity is required',
        min: 0,
        decimals,
      }),
      deliveryCompletion: z.enum(ReceiptDeliveryCompletionValues),
    })
    .superRefine(enforceRejectedWithinReceived)
    .superRefine((data, ctx) => {
      if (data.writtenOffQuantity <= data.receivedQty) return;
      ctx.addIssue({
        code: 'custom',
        path: ['writtenOffQuantity'],
        message: 'Cannot be more than the received quantity.',
      });
    });
}
export type UpdateGoodsReceiptItemFormData = z.infer<ReturnType<typeof buildUpdateGoodsReceiptItemSchema>>;

// A batch of an item with a unit whose size varies by batch is measured as well
export function buildGoodsReceiptLotSchema(unit: BatchUnit | null | undefined) {
  return z
    .object({
      lotNumber: z.string({ error: 'Lot number is required' }).min(1, 'Lot number is required').max(100),
      manufacturingDate: z.string().nullable().optional(),
      expiryDate: z.string({ error: 'Expiry date is required' }).min(1, 'Expiry date is required'),
      mrp: zodCurrencyField({ positive: true }).optional(),
      size: batchSizeField(unit),
    })
    .refine((data) => !data.manufacturingDate || new Date(data.expiryDate) > new Date(data.manufacturingDate), {
      message: 'Expiry date must be after manufacturing date',
      path: ['expiryDate'],
    });
}
export type GoodsReceiptLotFormData = z.infer<ReturnType<typeof buildGoodsReceiptLotSchema>>;

// Quantity rules depend on the unit's decimals, the undistributed quantity and the serials already on the line; an item
// counted in pieces and received in another unit is asked for its pieces instead
export function buildGoodsReceiptLineSchema(options: {
  decimals: number;
  byPieces: boolean;
  min?: number;
  max?: number;
}) {
  return z.object({
    goodsReceiptLotId: z.uuid().optional(),
    locationId: z.uuid('Location is required'),
    pieces: numericFieldWhen(options.byPieces, { required: 'Pieces are required', positive: true, integer: true }),
    quantity: numericFieldWhen(!options.byPieces, {
      required: 'Quantity is required',
      positive: true,
      decimals: options.decimals,
      ...(options.min != null
        ? { min: options.min, minMessage: `Cannot be less than the ${options.min} serials already on this line.` }
        : {}),
      ...(options.max != null ? { max: options.max } : {}),
    }),
  });
}
export type GoodsReceiptLineFormData = z.infer<ReturnType<typeof buildGoodsReceiptLineSchema>>;

export const addGoodsReceiptLineItemSchema = z.object({
  serialNumber: z.string({ error: 'Serial number is required' }).min(1, 'Serial number is required').max(100),
});
export type AddGoodsReceiptLineItemFormData = z.infer<typeof addGoodsReceiptLineItemSchema>;
