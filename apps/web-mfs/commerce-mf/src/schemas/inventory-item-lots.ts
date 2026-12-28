import type { DisplayQuantity } from '@vritti/quantum-ui/format';
import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import type { MeasuredBatchSize } from './batch-size';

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
  // Whole pieces, for stock counted in pieces of its own weight
  packQty: number | null;
  // What the batch was measured at; null for an item whose sizes are all fixed
  size: MeasuredBatchSize | null;
  createdAt: string;
  updatedAt: string;
  display: Record<'stockedQuantity' | 'reservedQuantity' | 'availableQuantity', DisplayQuantity | null>;
}

export type InventoryItemLotsTableResponse = TableResponse<InventoryItemLotData>;

export type InventoryItemLotSelectSource = 'id' | 'lotNumber';

export type InventoryItemLotSelectSort = 'expiry' | 'lotNumber' | 'newest';
