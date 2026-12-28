import type { DisplayQuantity } from '@vritti/quantum-ui/format';
import type { TableResponse } from '@vritti/quantum-ui/types/api-response';

export type InventoryItemQuantStatus = 'FRESH' | 'EXPIRING_SOON' | 'EXPIRED';

export interface InventoryItemQuantData {
  id: string;
  inventoryItemId: string;
  locationId: string;
  locationName: string | null;
  locationPath: string | null;
  lotId: string | null;
  lotNumber: string | null;
  quantity: number;
  reservedQuantity: number;
  availableQuantity: number;
  // Whole pieces, for stock counted in pieces of its own weight
  packQty: number | null;
  availablePackQty: number | null;
  packUomSymbol: string | null;
  manufacturingDate: string | null;
  expiryDate: string | null;
  createdAt: string;
  updatedAt: string;
  display: Record<'quantity' | 'reservedQuantity' | 'availableQuantity', DisplayQuantity | null>;
}

export type QuantSelectSource = 'id' | 'lotNumber' | 'name' | 'pathBreadcrumb';

export type QuantSelectSort = 'expiry' | 'location';

export interface QuantSelectFields {
  quantity: number;
  symbol: string;
  pathBreadcrumb: string | null;
  // Whole pieces, for stock counted in pieces of its own weight
  packQty: number | null;
  packUomId: string | null;
  packUomSymbol: string | null;
}

export const QuantPickerModeValues = {
  ITEM: 'item',
  ALL: 'all',
} as const;

export type InventoryItemQuantsTableResponse = TableResponse<InventoryItemQuantData>;
