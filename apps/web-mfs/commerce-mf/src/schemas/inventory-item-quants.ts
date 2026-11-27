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
  manufacturingDate: string | null;
  expiryDate: string | null;
  createdAt: string;
  updatedAt: string;
  display: Record<'quantity' | 'reservedQuantity' | 'availableQuantity', DisplayQuantity | null>;
}

// What a quant picker's options carry, as select-api/inventory-item-quants returns them: the quantity on hand, with its
// unit's symbol when the picker narrows to one item (inventoryItemId) and its location's path otherwise
export interface QuantSelectFields {
  quantity: number;
  symbol?: string;
  pathBreadcrumb?: string | null;
}

export type InventoryItemQuantsTableResponse = TableResponse<InventoryItemQuantData>;
