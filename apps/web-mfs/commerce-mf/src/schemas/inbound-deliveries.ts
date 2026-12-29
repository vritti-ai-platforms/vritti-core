import type { DisplayQuantity } from '@vritti/quantum-ui/format';
import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { decimalsMessage, fitsDecimals, z, zodNumericField } from '@vritti/quantum-ui/zod';
import type { PurchaseOrderReceiptStatus, PurchaseOrderStatus } from '@/schemas/purchase-orders';
import type { PurchaseRef } from '@/schemas/purchases';
import type { ImportConsignmentStatus } from './import-consignments';

export const InboundDeliveryStatusValues = {
  PLANNED: 'PLANNED',
  IN_TRANSIT: 'IN_TRANSIT',
  ARRIVED: 'ARRIVED',
  PARTIALLY_RECEIVED: 'PARTIALLY_RECEIVED',
  RECEIVED: 'RECEIVED',
  CANCELLED: 'CANCELLED',
} as const;
export type InboundDeliveryStatus = (typeof InboundDeliveryStatusValues)[keyof typeof InboundDeliveryStatusValues];

export const InboundDeliverySourceValues = {
  ANNOUNCED: 'ANNOUNCED',
  GOODS_RECEIPT: 'GOODS_RECEIPT',
  SUPPLIER_BILLING: 'SUPPLIER_BILLING',
  SHIPPED: 'SHIPPED',
} as const;
export type InboundDeliverySource = (typeof InboundDeliverySourceValues)[keyof typeof InboundDeliverySourceValues];

export const inboundDeliverySourceConfig: Record<InboundDeliverySource, { label: string }> = {
  ANNOUNCED: { label: 'Announced' },
  GOODS_RECEIPT: { label: 'From Goods Receipt' },
  SUPPLIER_BILLING: { label: 'From Supplier Invoice' },
  SHIPPED: { label: 'Shipped by Our Site' },
};

export type ManualInboundDeliveryStatus = Extract<InboundDeliveryStatus, 'IN_TRANSIT' | 'ARRIVED' | 'CANCELLED'>;

export const inboundDeliveryStatusConfig: Record<
  InboundDeliveryStatus,
  { label: string; variant: 'secondary' | 'outline' | 'destructive' | 'success' | 'warning' }
> = {
  PLANNED: { label: 'Planned', variant: 'outline' },
  IN_TRANSIT: { label: 'In Transit', variant: 'secondary' },
  ARRIVED: { label: 'Arrived', variant: 'success' },
  PARTIALLY_RECEIVED: { label: 'Partially Received', variant: 'warning' },
  RECEIVED: { label: 'Received', variant: 'success' },
  CANCELLED: { label: 'Cancelled', variant: 'destructive' },
};

export const manualInboundDeliveryStatusTransitions: Record<InboundDeliveryStatus, ManualInboundDeliveryStatus[]> = {
  PLANNED: ['IN_TRANSIT', 'ARRIVED', 'CANCELLED'],
  IN_TRANSIT: ['ARRIVED', 'CANCELLED'],
  ARRIVED: ['CANCELLED'],
  PARTIALLY_RECEIVED: [],
  RECEIVED: [],
  CANCELLED: [],
};

// How many rows each tab of an inbound delivery's detail page lists
export interface InboundDeliveryCounts {
  lineCount: number;
}

// What the import a delivery arrives on still needs before the delivery can be received, in words
export interface ReceiptBlockers {
  blockers: string[];
}

export interface InboundDeliveryData {
  id: string;
  deliveryNumber: string;
  legalEntityId: string;
  siteId: string;
  siteName?: string;
  siteCode?: string;
  supplierId: string;
  supplierName: string;
  purchases: PurchaseRef[];
  status: InboundDeliveryStatus;
  source: InboundDeliverySource;
  expectedDeliveryDate: string;
  carrier: string | null;
  trackingNumber: string | null;
  supplierDeliveryNoteNumber: string | null;
  supplierDeliveryNoteDate: string | null;
  notes: string | null;
  lineCount: number;
  poNumbers: string[];
  goodsReceiptCount: number;
  draftGoodsReceiptId: string | null;
  isEditable: boolean;
  canCancel: boolean;
  canDelete: boolean;
  canReceive: boolean;
  // The import consignment it arrives on; its lines then stay as they are
  importConsignmentId: string | null;
  importConsignmentNumber: string | null;
  importConsignmentStatus: ImportConsignmentStatus | null;
  createdAt: string;
  updatedAt: string;
}

export interface InboundDeliveryLineData {
  id: string;
  inboundDeliveryId: string;
  purchaseOrderItemId: string;
  purchaseOrderId: string;
  poNumber: string;
  poStatus: PurchaseOrderStatus;
  poReceiptStatus: PurchaseOrderReceiptStatus;
  inventoryItemId: string;
  inventoryItemName: string;
  uomId: string;
  uomSymbol: string;
  decimals: number;
  orderedQty: number;
  poReceivedQty: number;
  quantity: number;
  primaryUomQty: number;
  receivedOnDeliveryQty: number;
  receivedOnDeliveryPrimaryQty: number;
  openQty: number;
  maxQuantity: number;
  createdAt: string;
  display: Record<'primaryUomQty' | 'receivedOnDeliveryPrimaryQty', DisplayQuantity | null>;
}

export type InboundDeliveriesTableResponse = TableResponse<InboundDeliveryData>;
export type InboundDeliveryLinesTableResponse = TableResponse<InboundDeliveryLineData>;

export interface CreateInboundDeliveryPayload {
  purchasingOrganizationId: string;
  supplierId: string;
  expectedDeliveryDate: string;
  carrier?: string | null;
  trackingNumber?: string | null;
  supplierDeliveryNoteNumber?: string | null;
  supplierDeliveryNoteDate?: string | null;
  notes?: string | null;
}

export interface UpdateInboundDeliveryPayload {
  id: string;
  expectedDeliveryDate?: string;
  carrier?: string | null;
  trackingNumber?: string | null;
  supplierDeliveryNoteNumber?: string | null;
  supplierDeliveryNoteDate?: string | null;
  notes?: string | null;
}

export interface UpdateInboundDeliveryStatusPayload {
  id: string;
  status: ManualInboundDeliveryStatus;
}

export interface InboundDeliveryLineInput {
  purchaseOrderItemId: string;
  quantity: number;
}

export interface AddInboundDeliveryLinesPayload {
  id: string;
  lines: InboundDeliveryLineInput[];
}

export interface InboundDeliveryLineRef {
  id: string;
  lineId: string;
}

export interface UpdateInboundDeliveryLinePayload extends InboundDeliveryLineRef {
  quantity: number;
}

export type DeliverablePurchaseOrderItemSelectSource = 'id' | 'name' | 'poNumber';

export type DeliverablePurchaseOrderItemSelectSort = 'poNumber' | 'name';

export interface DeliverablePurchaseOrderItemSelectFields {
  purchaseOrderId: string;
  poNumber: string;
  poStatus: PurchaseOrderStatus;
  poReceiptStatus: PurchaseOrderReceiptStatus;
  expectedDeliveryDate: string;
  uomQty: string;
  primaryUomQty: string;
  freePrimaryQty: string;
  receivedPrimaryQty: string;
  deliverablePrimaryQty: string;
  deliverableQty: number;
  uomSymbol: string;
  decimals: number;
}

export type ReceivableInboundDeliverySelectSource = 'id' | 'deliveryNumber' | 'displayName';

export type ReceivableInboundDeliverySelectSort = 'expected' | 'number';

export interface ReceivableInboundDeliverySelectFields {
  supplierId: string;
  supplierName: string;
  expectedDeliveryDate: string;
  siteId: string;
}

export interface DeliverablePurchaseOrderLine {
  purchaseOrderItemId: string;
  inventoryItemName: string;
  poNumber: string;
  uomSymbol: string;
  decimals: number;
  uomQty: number;
  primaryUomQty: number;
  deliverableQty: number;
  deliverablePrimaryQty: number;
}

const expectedDeliveryDateField = z
  .string({ error: 'Expected delivery date is required' })
  .min(1, 'Expected delivery date is required');

const supplierDeliveryNoteShape = {
  supplierDeliveryNoteNumber: z.string().max(100, 'At most 100 characters'),
  supplierDeliveryNoteDate: z.string().nullish(),
};

const deliveryDetailsShape = {
  expectedDeliveryDate: expectedDeliveryDateField,
  carrier: z.string(),
  trackingNumber: z.string(),
  ...supplierDeliveryNoteShape,
  notes: z.string(),
};

// An announced delivery's note is issued before the goods arrive, so it cannot be dated after the expected day
export function noteDatedByExpectedDay(data: {
  expectedDeliveryDate: string;
  supplierDeliveryNoteDate?: string | null;
}) {
  return !data.supplierDeliveryNoteDate || data.supplierDeliveryNoteDate <= data.expectedDeliveryDate;
}

export const noteDateRefinement = {
  message: 'Cannot be after the expected delivery date',
  path: ['supplierDeliveryNoteDate'],
};

export const createInboundDeliverySchema = z
  .object({
    purchasingOrganizationId: z.uuid('Purchasing org is required'),
    supplierId: z.uuid('Supplier is required'),
    ...deliveryDetailsShape,
  })
  .refine(noteDatedByExpectedDay, noteDateRefinement);

export type CreateInboundDeliveryFormData = z.infer<typeof createInboundDeliverySchema>;

export const updateInboundDeliverySchema = z
  .object(deliveryDetailsShape)
  .refine(noteDatedByExpectedDay, noteDateRefinement);

export type UpdateInboundDeliveryFormData = z.infer<typeof updateInboundDeliverySchema>;

// `findLine` resolves a picked purchase order line, so each quantity is checked against what is still left to deliver
// of it and against its unit
export function buildAddInboundDeliveryLinesSchema(
  findLine: (purchaseOrderItemId: string) => DeliverablePurchaseOrderLine | undefined,
) {
  return z.object({
    lines: z
      .array(
        z.object({
          purchaseOrderItemId: z.uuid('Purchase order line is required'),
          quantity: zodNumericField({ required: 'Quantity is required', positive: true }),
        }),
      )
      .min(1, 'Pick at least one purchase order line')
      .superRefine((lines, ctx) => {
        lines.forEach((line, index) => {
          const picked = findLine(line.purchaseOrderItemId);
          if (!picked) return;
          if (!fitsDecimals(line.quantity, picked.decimals)) {
            ctx.addIssue({ code: 'custom', path: [index, 'quantity'], message: decimalsMessage(picked.decimals) });
          } else if (line.quantity > picked.deliverableQty) {
            ctx.addIssue({
              code: 'custom',
              path: [index, 'quantity'],
              message: `Cannot exceed what is left to deliver (${picked.deliverableQty}).`,
            });
          }
        });
      }),
  });
}

export type AddInboundDeliveryLinesFormData = z.infer<ReturnType<typeof buildAddInboundDeliveryLinesSchema>>;

// A line cannot drop below what has been received against it on this delivery, nor rise past what the PO line has open
export function buildUpdateInboundDeliveryLineSchema({
  min,
  max,
  decimals,
}: {
  min: number;
  max: number;
  decimals: number;
}) {
  return z.object({
    quantity: zodNumericField({
      required: 'Quantity is required',
      positive: true,
      decimals,
      max,
      maxMessage: `Cannot exceed what the purchase order line has open (${max}).`,
      ...(min > 0 ? { min, minMessage: `Cannot be less than already received on this delivery (${min}).` } : {}),
    }),
  });
}

export type UpdateInboundDeliveryLineFormData = z.infer<ReturnType<typeof buildUpdateInboundDeliveryLineSchema>>;
