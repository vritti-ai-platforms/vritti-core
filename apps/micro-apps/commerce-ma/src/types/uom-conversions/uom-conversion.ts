export const UomSizeKindValues = {
  FIXED: 'FIXED',
  PIECES_BY_BATCH: 'PIECES_BY_BATCH',
  CONTENT_BY_BATCH: 'CONTENT_BY_BATCH',
} as const;
export type UomSizeKind = (typeof UomSizeKindValues)[keyof typeof UomSizeKindValues];

// Per-inventory-item UOM conversion override (mirrors the InventoryItemUomConversion GraphQL type).
export interface UomConversion {
  id: string;
  inventoryItemId: string;
  uomId: string;
  uomName: string;
  uomSymbol: string;
  // Count of the item's PRIMARY UOM in the ratio (1 Strip = 14 Each → primaryUomQty=14).
  primaryUomQty: number;
  // Count of THIS (alternative) UOM in the ratio (1 Strip = 14 Each → uomQty=1).
  uomQty: number;
  // Whether the ratio is exact, or the usual size of one measured on every batch, and how far a batch may be from it
  sizeKind: UomSizeKind;
  tolerancePercent: number | null;
  toPrimaryConversionFactor: number;
  toUomConversionFactor: number;
  canEdit: boolean;
  canDelete: boolean;
  createdAt: string;
  updatedAt: string;
}
