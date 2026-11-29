import type { DisplayQuantity } from '@vritti/quantum-ui/format';
import type { TableResponse } from '@vritti/quantum-ui/types/api-response';

export type InventoryItemLotStatus = 'FRESH' | 'EXPIRING_SOON' | 'EXPIRED';

export interface InventoryItemLotData {
  id: string;
  inventoryItemId: string;
  lotNumber: string;
  manufacturingDate: string | null;
  expiryDate: string;
  stockedQuantity: number;
  reservedQuantity: number;
  availableQuantity: number;
  createdAt: string;
  updatedAt: string;
  display: Record<'stockedQuantity' | 'reservedQuantity' | 'availableQuantity', DisplayQuantity | null>;
}

export type InventoryItemLotsTableResponse = TableResponse<InventoryItemLotData>;

export type InventoryItemLotSelectSource = 'id' | 'lotNumber';

export type InventoryItemLotSelectSort = 'expiry' | 'lotNumber' | 'newest';
