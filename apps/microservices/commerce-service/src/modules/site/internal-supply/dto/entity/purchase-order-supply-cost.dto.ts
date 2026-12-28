import type { CurrencyAmountDto } from '@vritti/api-sdk/money';

export const PurchaseOrderSupplyCostKindValues = { PRICED: 'PRICED', COST: 'COST', NOT_SHOWN: 'NOT_SHOWN' } as const;

export interface PurchaseOrderLineCostDto {
  purchaseOrderItemId: string;
  // What one of the line's units and all it orders cost the supplying site; null while that site has not valued the item
  cost: { unitCost: CurrencyAmountDto; totalCost: CurrencyAmountDto } | null;
}

// What a PO listed among others comes to, as PurchaseOrderSupplyCostDto says it for one, without its lines
export interface PurchaseOrderSupplyTotalDto {
  purchaseOrderId: string;
  total:
    | { kind: typeof PurchaseOrderSupplyCostKindValues.PRICED }
    | { kind: typeof PurchaseOrderSupplyCostKindValues.NOT_SHOWN }
    | { kind: typeof PurchaseOrderSupplyCostKindValues.COST; totalCost: CurrencyAmountDto | null };
}

// What a PO's goods cost the site of ours that supplies them when no invoice follows, or that the PO's own prices stand,
// or that the workspace may not read the supplying site's cost
export type PurchaseOrderSupplyCostDto =
  | { kind: typeof PurchaseOrderSupplyCostKindValues.PRICED }
  | { kind: typeof PurchaseOrderSupplyCostKindValues.NOT_SHOWN }
  | {
      kind: typeof PurchaseOrderSupplyCostKindValues.COST;
      lines: PurchaseOrderLineCostDto[];
      // Null while any line has no cost
      totalCost: CurrencyAmountDto | null;
    };
