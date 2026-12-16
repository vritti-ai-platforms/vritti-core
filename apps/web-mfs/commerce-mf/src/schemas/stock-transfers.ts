import type { Address } from '@vritti/quantum-ui/address';
import type { BadgeProps } from '@vritti/quantum-ui/Badge';
import type { CurrencyValue } from '@vritti/quantum-ui/currency';
import Decimal from '@vritti/quantum-ui/decimal';
import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z, zodNumericField } from '@vritti/quantum-ui/zod';

type BadgeVariant = BadgeProps['variant'];

export const StockTransferStatusValues = {
  DRAFT: 'DRAFT',
  REQUESTED: 'REQUESTED',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
} as const;

export type StockTransferStatus = (typeof StockTransferStatusValues)[keyof typeof StockTransferStatusValues];

export const stockTransferStatusConfig: Record<StockTransferStatus, { label: string; variant: BadgeVariant }> = {
  DRAFT: { label: 'Draft', variant: 'outline' },
  REQUESTED: { label: 'Requested', variant: 'info' },
  COMPLETED: { label: 'Completed', variant: 'success' },
  CANCELLED: { label: 'Cancelled', variant: 'destructive' },
};

export const StockTransferViewValues = {
  INCOMING: 'INCOMING',
  OUTGOING: 'OUTGOING',
} as const;

export type StockTransferView = (typeof StockTransferViewValues)[keyof typeof StockTransferViewValues];

export const stockTransferViewConfig: Record<StockTransferView, { label: string }> = {
  INCOMING: { label: 'Incoming' },
  OUTGOING: { label: 'Outgoing' },
};

export const StockTransferDocumentTypeValues = {
  DELIVERY_NOTE: 'DELIVERY_NOTE',
  TAX_INVOICE: 'TAX_INVOICE',
} as const;

export type StockTransferDocumentType =
  (typeof StockTransferDocumentTypeValues)[keyof typeof StockTransferDocumentTypeValues];

export const stockTransferDocumentTypeConfig: Record<
  StockTransferDocumentType,
  { label: string; variant: BadgeVariant }
> = {
  DELIVERY_NOTE: { label: 'Delivery note', variant: 'outline' },
  TAX_INVOICE: { label: 'Tax invoice', variant: 'info' },
};

export const StockTransferReceiptLineTypeValues = {
  RECEIVED: 'RECEIVED',
  WRITTEN_OFF: 'WRITTEN_OFF',
} as const;

export type StockTransferReceiptLineType =
  (typeof StockTransferReceiptLineTypeValues)[keyof typeof StockTransferReceiptLineTypeValues];

export const stockTransferReceiptLineTypeConfig: Record<
  StockTransferReceiptLineType,
  { label: string; variant: BadgeVariant }
> = {
  RECEIVED: { label: 'Received', variant: 'success' },
  WRITTEN_OFF: { label: 'Written off', variant: 'destructive' },
};

export const StockTransferActionValues = {
  EDIT: 'EDIT',
  REQUEST: 'REQUEST',
  CANCEL: 'CANCEL',
  DELETE: 'DELETE',
  RECEIVE: 'RECEIVE',
  ISSUE: 'ISSUE',
} as const;

export type StockTransferAction = (typeof StockTransferActionValues)[keyof typeof StockTransferActionValues];

export interface StockTransferSite {
  id: string;
  name: string;
  code: string;
}

export interface StockTransferPartySite extends StockTransferSite {
  registrationNumber: string | null;
}

export interface StockTransferSupplier {
  id: string;
  name: string;
}

export interface StockTransferPurchasingOrganization {
  id: string;
  name: string;
  code: string;
}

export interface StockTransferProgress {
  requestedQty: number;
  issuedQty: number;
  inTransitQty: number;
  receivedQty: number;
  writtenOffQty: number;
  cancelledQty: number;
}

export interface StockTransferTableRow {
  id: string;
  transferNumber: string;
  status: StockTransferStatus;
  supplier: StockTransferSupplier;
  supplyingSite: StockTransferSite;
  receivingSite: StockTransferSite;
  itemCount: number;
  requestedAt: string | null;
  progress: StockTransferProgress;
  createdAt: string;
}

export type StockTransfersTableResponse = TableResponse<StockTransferTableRow>;

// Between two legal entities, what the stock is sold at and when the supplying company's invoices fall due
export interface StockTransferIntercompany {
  markupPercent: number;
  paymentTerm: { id: string; name: string };
}

// When and why an issue was taken back before anything of it arrived
export interface StockTransferIssueReversal {
  reversedAt: string;
  reason: string;
}

export const StockTransferLossBearerValues = {
  SUPPLYING: 'SUPPLYING',
  RECEIVING: 'RECEIVING',
} as const;

export type StockTransferLossBearer =
  (typeof StockTransferLossBearerValues)[keyof typeof StockTransferLossBearerValues];

export const lossBearerOptions = [
  {
    value: StockTransferLossBearerValues.SUPPLYING,
    label: "The supplying company's — its invoice is credited for what was written off",
  },
  {
    value: StockTransferLossBearerValues.RECEIVING,
    label: 'Ours — the invoice stands and we pay it in full',
  },
];

export interface StockTransferDetail {
  id: string;
  transferNumber: string;
  status: StockTransferStatus;
  supplier: StockTransferSupplier;
  supplyingSite: StockTransferPartySite;
  receivingSite: StockTransferPartySite;
  purchasingOrganization: StockTransferPurchasingOrganization;
  intercompany: StockTransferIntercompany | null;
  notes: string | null;
  cancelReason: string | null;
  itemCount: number;
  progress: StockTransferProgress;
  requestedAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StockTransferBlockers {
  edit: string | null;
  request: string | null;
  cancel: string | null;
  delete: string | null;
  receive: string | null;
  issue: string | null;
}

export interface StockTransferActions {
  availableActions: StockTransferAction[];
  blockers: StockTransferBlockers;
}

export interface StockTransferItemRow {
  id: string;
  inventoryItemId: string;
  inventoryItemName: string;
  sku: string;
  uomId: string;
  uomSymbol: string;
  stockUomSymbol: string;
  unitQty: number;
  stockQty: number;
  issuedQty: number;
  inTransitQty: number;
  receivedQty: number;
  writtenOffQty: number;
  cancelledQty: number;
  remainingQty: number;
  neededBy: string | null;
  cancelReason: string | null;
  purchaseItemAllocationId: string | null;
}

export type StockTransferItemsTableResponse = TableResponse<StockTransferItemRow>;

export interface StockTransferSalesInvoice {
  id: string;
  invoiceNumber: string;
}

export interface StockTransferIssueRow {
  id: string;
  issueNumber: string;
  issueDate: string;
  documentType: StockTransferDocumentType;
  valueAtCost: CurrencyValue;
  transportDocumentNumber: string | null;
  salesInvoice: StockTransferSalesInvoice | null;
  reversal: StockTransferIssueReversal | null;
  lineCount: number;
  createdAt: string;
}

export type StockTransferIssuesTableResponse = TableResponse<StockTransferIssueRow>;

export interface StockTransferReceiptRow {
  id: string;
  receiptNumber: string;
  receiptDate: string;
  lineCount: number;
  createdAt: string;
}

export type StockTransferReceiptsTableResponse = TableResponse<StockTransferReceiptRow>;

// The document an issue travelled with, named as the rule it was issued under named it
export interface StockTransferTransportDocument {
  name: string;
  number: string;
  date: string;
  validUntil: string | null;
  vehicleNumber: string | null;
  transporterName: string | null;
  transporterId: string | null;
  distanceKm: number | null;
}

export interface StockTransferIssueLine {
  id: string;
  inventoryItemId: string;
  inventoryItemName: string;
  sku: string;
  stockUomSymbol: string;
  locationName: string | null;
  lotNumber: string | null;
  expiryDate: string | null;
  stockQty: number;
  unitCost: CurrencyValue;
}

export interface StockTransferIssueTransfer {
  id: string;
  transferNumber: string;
}

export interface StockTransferIssueDetail {
  id: string;
  issueNumber: string;
  transfer: StockTransferIssueTransfer;
  supplyingSite: StockTransferSite;
  receivingSite: StockTransferSite;
  issueDate: string;
  documentType: StockTransferDocumentType;
  valueAtCost: CurrencyValue;
  transportDocument: StockTransferTransportDocument | null;
  salesInvoice: StockTransferSalesInvoice | null;
  reversal: StockTransferIssueReversal | null;
  senderAddress: Address;
  receiverAddress: Address;
  postedAt: string;
  createdAt: string;
  lines: StockTransferIssueLine[];
}

export interface StockTransferPlanItem {
  id: string;
  name: string;
  sku: string;
  stockUomSymbol: string;
  allowDecimal: boolean;
}

export interface StockTransferIssuePick {
  quantId: string;
  locationId: string;
  locationName: string | null;
  lotId: string | null;
  lotNumber: string | null;
  expiryDate: string | null;
  availableStockQty: number;
  stockQty: number;
  unitCost: CurrencyValue;
}

export interface StockTransferIssuePlanItem {
  transferItemId: string;
  item: StockTransferPlanItem;
  remainingStockQty: number;
  picks: StockTransferIssuePick[];
}

export interface StockTransferIssuePlanTransportDocument {
  name: string;
  threshold: CurrencyValue;
  // Whether the planned picks at cost reach the threshold; a tax invoice is checked against its total once raised
  requiredAtCost: boolean;
}

export interface StockTransferIssuePlan {
  items: StockTransferIssuePlanItem[];
  documentType: StockTransferDocumentType;
  valueAtCost: CurrencyValue;
  // The document goods sent from the supplying site's country or region travel with above a value; null where none is
  // required
  transportDocument: StockTransferIssuePlanTransportDocument | null;
}

export interface StockTransferReceiptPlanLine {
  issueLineId: string;
  issueNumber: string;
  item: StockTransferPlanItem;
  lotNumber: string | null;
  expiryDate: string | null;
  inTransitStockQty: number;
}

export interface CreateStockTransferPayload {
  supplierId: string;
  purchasingOrganizationId: string;
  notes?: string;
}

export interface CreatedStockTransfer {
  id: string;
  transferNumber: string;
}

export interface ChangeStockTransferNotesPayload {
  id: string;
  notes: string | null;
}

export interface AddStockTransferItemPayload {
  id: string;
  inventoryItemId: string;
  uomId: string;
  unitQty: number;
  neededBy?: string;
}

export interface UpdateStockTransferItemPayload {
  id: string;
  itemId: string;
  uomId?: string;
  unitQty?: number;
  neededBy?: string | null;
}

export interface StockTransferItemRef {
  id: string;
  itemId: string;
}

export interface CancelStockTransferPayload {
  id: string;
  reason: string;
}

export interface CancelStockTransferItemPayload extends StockTransferItemRef {
  reason: string;
}

export interface IssueStockTransferTransportDocumentPayload {
  number: string;
  date: string;
  validUntil?: string;
  vehicleNumber?: string;
  transporterName?: string;
  transporterId?: string;
  distanceKm?: number;
}

export interface IssueStockTransferPayload {
  id: string;
  issueDate?: string;
  lines: { transferItemId: string; picks: { quantId: string; stockQty: number }[] }[];
  transportDocument?: IssueStockTransferTransportDocumentPayload;
}

export interface CreatedStockTransferIssue {
  id: string;
  issueNumber: string;
  documentType: StockTransferDocumentType;
  salesInvoiceId: string | null;
  salesInvoiceNumber: string | null;
}

export interface ReceiveStockTransferPayload {
  id: string;
  receiptDate?: string;
  lines: { issueLineId: string; stockQty: number; locationId: string }[];
}

export interface CreatedStockTransferItem {
  id: string;
}

export interface StockTransferCounts {
  items: number;
  issues: number;
  receipts: number;
}

export interface CreatedStockTransferReceipt {
  id: string;
  receiptNumber: string;
}

export interface WriteOffStockTransferPayload {
  id: string;
  reason: string;
  lossBorneBy?: StockTransferLossBearer;
  lines: { issueLineId: string; stockQty: number }[];
}

export interface ReverseStockTransferIssuePayload {
  id: string;
  issueId: string;
  reason: string;
}

// The document an issue between the two sites makes: a delivery note between sites under one tax registration number,
// a tax invoice between two; unknown until the registration numbers are taken at Request
export function expectedDocumentType(
  transfer: Pick<StockTransferDetail, 'supplyingSite' | 'receivingSite'>,
): StockTransferDocumentType | null {
  const { registrationNumber: from } = transfer.supplyingSite;
  const { registrationNumber: to } = transfer.receivingSite;
  if (!from || !to) return null;
  return from === to ? StockTransferDocumentTypeValues.DELIVERY_NOTE : StockTransferDocumentTypeValues.TAX_INVOICE;
}

const notesField = z.string().max(1000, 'Notes must be at most 1000 characters');

const reasonField = z
  .string({ error: 'Reason is required' })
  .trim()
  .min(1, 'Reason is required')
  .max(1000, 'Reason must be at most 1000 characters');

export const reverseStockTransferIssueSchema = z.object({ reason: reasonField });

export type ReverseStockTransferIssueFormData = z.infer<typeof reverseStockTransferIssueSchema>;

export const createStockTransferSchema = z.object({
  purchasingOrganizationId: z.uuid('Purchasing org is required'),
  supplierId: z.uuid('Supplying site is required'),
  notes: notesField,
});

export type CreateStockTransferFormData = z.infer<typeof createStockTransferSchema>;

export const stockTransferNotesSchema = z.object({ notes: notesField });

export type StockTransferNotesFormData = z.infer<typeof stockTransferNotesSchema>;

export const stockTransferReasonSchema = z.object({ reason: reasonField });

export type StockTransferReasonFormData = z.infer<typeof stockTransferReasonSchema>;

// The item form, whole units only when the unit picked takes no decimals
export function buildStockTransferItemSchema({ allowDecimal }: { allowDecimal: boolean }) {
  return z.object({
    inventoryItemId: z.uuid('Item is required'),
    uomId: z.uuid('Unit is required'),
    unitQty: zodNumericField({ required: 'Quantity is required', positive: true, integer: !allowDecimal }),
    neededBy: z.string().nullish(),
  });
}

export type StockTransferItemFormData = z.infer<ReturnType<typeof buildStockTransferItemSchema>>;

const optionalText = (max: number, label: string) => z.string().max(max, `${label} must be at most ${max} characters`);

// The issue form: each pick within what its batch holds, each item within what is left to issue, something issued, and
// the transport document when the plan's value at cost reaches the threshold of the supplying site's country or region
export function buildIssueStockTransferSchema(plan: StockTransferIssuePlan) {
  const items = new Map(plan.items.map((item) => [item.transferItemId, item]));
  return z
    .object({
      issueDate: z.string().nullish(),
      lines: z.array(
        z.object({
          transferItemId: z.uuid(),
          picks: z.array(z.object({ quantId: z.uuid(), stockQty: zodNumericField({ required: 'Required', min: 0 }) })),
        }),
      ),
      transportDocument: z.object({
        number: optionalText(50, 'Document number'),
        date: z.string().nullish(),
        validUntil: z.string().nullish(),
        vehicleNumber: optionalText(20, 'Vehicle number'),
        transporterName: optionalText(255, 'Transporter name'),
        transporterId: optionalText(50, 'Transporter ID'),
        distanceKm: zodNumericField({ nullable: true, integer: true, positive: true }),
      }),
    })
    .superRefine((data, ctx) => {
      let issuing = new Decimal(0);
      data.lines.forEach((line, lineIndex) => {
        const item = items.get(line.transferItemId);
        if (!item) return;
        let lineTotal = new Decimal(0);
        line.picks.forEach((pick, pickIndex) => {
          const plannedPick = item.picks.find((planned) => planned.quantId === pick.quantId);
          const qty = new Decimal(pick.stockQty);
          lineTotal = lineTotal.plus(qty);
          if (plannedPick && qty.gt(plannedPick.availableStockQty)) {
            ctx.addIssue({
              code: 'custom',
              message: 'More than the batch holds',
              path: ['lines', lineIndex, 'picks', pickIndex, 'stockQty'],
            });
          } else if (!item.item.allowDecimal && !qty.isInteger()) {
            ctx.addIssue({
              code: 'custom',
              message: 'Must be a whole number',
              path: ['lines', lineIndex, 'picks', pickIndex, 'stockQty'],
            });
          }
        });
        if (lineTotal.gt(item.remainingStockQty)) {
          ctx.addIssue({
            code: 'custom',
            message: 'More than is left to issue',
            path: ['lines', lineIndex, 'picks', 0, 'stockQty'],
          });
        }
        issuing = issuing.plus(lineTotal);
      });
      if (issuing.lte(0)) {
        ctx.addIssue({ code: 'custom', message: 'Pick a quantity to issue', path: ['lines'] });
      }
      const transportDocumentNumber = data.transportDocument.number.trim();
      const required = plan.transportDocument;
      if (required?.requiredAtCost && !transportDocumentNumber) {
        ctx.addIssue({
          code: 'custom',
          message: `${required.name} number is required`,
          path: ['transportDocument', 'number'],
        });
      }
      if (transportDocumentNumber && !data.transportDocument.date) {
        ctx.addIssue({ code: 'custom', message: 'Document date is required', path: ['transportDocument', 'date'] });
      }
    });
}

export type IssueStockTransferFormData = z.infer<ReturnType<typeof buildIssueStockTransferSchema>>;

// The receive form: each line within what is in transit, with a location to put it away at
export function buildReceiveStockTransferSchema(plan: StockTransferReceiptPlanLine[]) {
  const lines = new Map(plan.map((line) => [line.issueLineId, line]));
  return z
    .object({
      receiptDate: z.string().nullish(),
      lines: z.array(
        z.object({
          issueLineId: z.uuid(),
          stockQty: zodNumericField({ required: 'Required', min: 0 }),
          locationId: z.uuid().optional(),
        }),
      ),
    })
    .superRefine((data, ctx) => {
      let receiving = new Decimal(0);
      data.lines.forEach((line, index) => {
        const planned = lines.get(line.issueLineId);
        const qty = new Decimal(line.stockQty);
        receiving = receiving.plus(qty);
        if (planned && qty.gt(planned.inTransitStockQty)) {
          ctx.addIssue({ code: 'custom', message: 'More than is in transit', path: ['lines', index, 'stockQty'] });
        } else if (planned && !planned.item.allowDecimal && !qty.isInteger()) {
          ctx.addIssue({ code: 'custom', message: 'Must be a whole number', path: ['lines', index, 'stockQty'] });
        }
        if (qty.gt(0) && !line.locationId) {
          ctx.addIssue({ code: 'custom', message: 'Location is required', path: ['lines', index, 'locationId'] });
        }
      });
      if (receiving.lte(0)) {
        ctx.addIssue({ code: 'custom', message: 'Enter a quantity to receive', path: ['lines'] });
      }
    });
}

export type ReceiveStockTransferFormData = z.infer<ReturnType<typeof buildReceiveStockTransferSchema>>;

// The write-off form: a reason, and each line within what is in transit
export function buildWriteOffStockTransferSchema(plan: StockTransferReceiptPlanLine[], intercompany: boolean) {
  const lines = new Map(plan.map((line) => [line.issueLineId, line]));
  return z
    .object({
      reason: reasonField,
      lossBorneBy: intercompany
        ? z.enum([StockTransferLossBearerValues.SUPPLYING, StockTransferLossBearerValues.RECEIVING], {
            error: 'Choose whose loss it is',
          })
        : z.undefined(),
      lines: z.array(z.object({ issueLineId: z.uuid(), stockQty: zodNumericField({ required: 'Required', min: 0 }) })),
    })
    .superRefine((data, ctx) => {
      let writingOff = new Decimal(0);
      data.lines.forEach((line, index) => {
        const planned = lines.get(line.issueLineId);
        const qty = new Decimal(line.stockQty);
        writingOff = writingOff.plus(qty);
        if (planned && qty.gt(planned.inTransitStockQty)) {
          ctx.addIssue({ code: 'custom', message: 'More than is in transit', path: ['lines', index, 'stockQty'] });
        }
      });
      if (writingOff.lte(0)) {
        ctx.addIssue({ code: 'custom', message: 'Enter a quantity to write off', path: ['lines'] });
      }
    });
}

export type WriteOffStockTransferFormData = z.infer<ReturnType<typeof buildWriteOffStockTransferSchema>>;
