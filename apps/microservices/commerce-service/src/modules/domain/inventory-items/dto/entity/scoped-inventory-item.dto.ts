import type { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type {
  DisplayUnitRatios,
  ReplenishmentMethod,
  SiteItemStatus,
  SiteStockLocation,
  StockStatus,
} from '@/db/schema';
import type { InventoryItemDto } from './inventory-item.dto';

export type SiteStockLocationDto = SiteStockLocation;

export type SiteStockTableItemDto = InventoryItemDto & {
  atSite: boolean;
  siteItemStatus: SiteItemStatus | null;
  blockedReason: string | null;
  replenishment: ReplenishmentMethod | null;
  reorderPoint: number | null;
  safetyStock: number | null;
  maxStock: number | null;
  onHand: number;
  stockValue: CurrencyAmountDto;
  stockStatus: StockStatus | null;
  locations: SiteStockLocationDto[];
  displayUnitRatios: DisplayUnitRatios;
  inTransit: number;
  onPoPrimaryQty: number;
  requestedPrimaryQty: number;
  incomingTransferPrimaryQty: number;
  committedPrimaryQty: number;
  purchasingGroupId: string | null;
  purchasingGroupName: string | null;
  purchasingGroupCode: string | null;
  canDelete: boolean;
};
