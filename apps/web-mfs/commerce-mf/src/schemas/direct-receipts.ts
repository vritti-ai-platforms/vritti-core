import type { CurrencyValue } from '@vritti/quantum-ui/currency';
import Decimal from '@vritti/quantum-ui/decimal';
import { z, zodCurrencyField, zodNumericField } from '@vritti/quantum-ui/zod';
import type { ContentPrice } from './batch-size';
import { type PurchaseExchangeRate, purchaseExchangeRatesShape } from './purchases';

// A released allocation of a supplier received directly that a direct receipt may still receive, its quantities in the
// allocation's unit unless named primary
export interface DirectReceiptOpenLine {
  allocationId: string;
  purchaseId: string;
  purchaseNumber: string;
  purchaseItemId: string;
  inventoryItemId: string;
  inventoryItemName: string;
  isLotTracked: boolean;
  uomId: string;
  uomSymbol: string;
  primaryUomSymbol: string;
  allocatedQty: number;
  openQty: number;
  openPrimaryQty: number;
  neededBy: string | null;
  unitPrice: CurrencyValue;
  contentPrice: ContentPrice | null;
  isPriced: boolean;
  // Why receiving it is refused: the site has blocked buying its item; null when it may be received
  receiveBlockedReason: string | null;
}

export interface DirectReceiptOpenLinesParams {
  supplierId: string;
  purchasingOrganizationId: string;
  siteId?: string;
}

export interface DirectReceiptOpenLinesQuery {
  supplierId?: string;
  purchasingOrganizationId?: string;
  siteId?: string;
}

export interface DirectReceiptLinePayload {
  allocationId: string;
  uomQty: number;
  unitPrice?: CurrencyValue;
  // Whether the unit price is for what the goods hold
  pricedByContent?: boolean;
}

export interface CreateDirectReceiptPayload {
  siteId?: string;
  purchasingOrganizationId: string;
  supplierId: string;
  receivedDate: string;
  supplierDeliveryNoteNumber?: string;
  supplierDeliveryNoteDate?: string;
  exchangeRates?: PurchaseExchangeRate[];
  lines: DirectReceiptLinePayload[];
}

export interface CreatedDirectReceipt {
  id: string;
  grNumber: string;
}

const directReceiptLineShape = {
  allocationId: z.uuid('Item is required'),
  uomQty: zodNumericField({ required: 'Quantity is required', positive: true, nonZero: true, decimals: 3 }),
  unitPrice: zodCurrencyField({ optional: true }),
  pricedByContent: z.boolean(),
  contentUomSymbol: z.string().optional(),
};

// `findOpenLine` resolves the picked allocation, so the quantity stays within what is open of it and an unpriced one
// carries the price it is received at
export function buildDirectReceiptLineSchema({
  findOpenLine,
}: {
  findOpenLine: (allocationId: string) => DirectReceiptOpenLine | undefined;
}) {
  return z.object(directReceiptLineShape).superRefine((line, ctx) => {
    const openLine = findOpenLine(line.allocationId);
    if (!openLine) return;
    if (new Decimal(line.uomQty).gt(openLine.openQty)) {
      ctx.addIssue({
        code: 'custom',
        path: ['uomQty'],
        message: `Cannot exceed what is left to receive (${openLine.openQty}).`,
      });
    }
    if (!openLine.isPriced && !line.unitPrice?.value) {
      ctx.addIssue({ code: 'custom', path: ['unitPrice'], message: 'Unit price is required for an unpriced item' });
    }
  });
}

export type DirectReceiptLineFormValues = z.input<ReturnType<typeof buildDirectReceiptLineSchema>>;
export type DirectReceiptLineFormData = z.output<ReturnType<typeof buildDirectReceiptLineSchema>>;

// The receipt with its lines; `findOpenLine` resolves each line's allocation, so no line receives more than is open of
// it and an unpriced one carries the price it is received at
export function buildDirectReceiptSchema({
  findOpenLine,
}: {
  findOpenLine: (allocationId: string) => DirectReceiptOpenLine | undefined;
}) {
  return z
    .object({
      purchasingOrganizationId: z.uuid('Purchasing org is required'),
      supplierId: z.uuid('Supplier is required'),
      receivedDate: z.string({ error: 'Received date is required' }).min(1, 'Received date is required'),
      supplierDeliveryNoteNumber: z.string().trim().max(100, 'At most 100 characters'),
      supplierDeliveryNoteDate: z.string().nullish(),
      exchangeRates: purchaseExchangeRatesShape,
      lines: z.array(z.object(directReceiptLineShape)).min(1, 'Add at least one line'),
    })
    .superRefine((data, ctx) => {
      const unpriced = data.lines
        .map((line) => ({ line, open: findOpenLine(line.allocationId) }))
        .filter(({ line, open }) => open && !open.isPriced && !line.unitPrice?.value);
      if (unpriced.length === 0) return;
      ctx.addIssue({
        code: 'custom',
        path: ['lines'],
        message: `Enter the price of ${unpriced.map(({ open }) => open?.inventoryItemName).join(', ')}`,
      });
    });
}

export type DirectReceiptFormValues = z.input<ReturnType<typeof buildDirectReceiptSchema>>;
export type DirectReceiptFormData = z.output<ReturnType<typeof buildDirectReceiptSchema>>;
