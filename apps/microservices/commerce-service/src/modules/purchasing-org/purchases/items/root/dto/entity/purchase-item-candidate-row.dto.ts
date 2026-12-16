import type { UnitRatioDto } from '@domain/uom-conversions/dto/entity/unit-ratio.dto';
import type { SiteStockTableRowDto } from '@/modules/site/inventory-items/root/dto/entity/site-stock-table-row.dto';

// An item the purchase's site carries that the purchase does not hold yet: its stock there as the site stock table
// shows it — with what is already on order for it — how much reaches its maximum, and the units its quantity can be
// entered in
export type PurchaseItemCandidateRowDto = SiteStockTableRowDto & {
  // Maximum stock less where the stock lands (on hand, on order, less committed), never below 0; null without levels
  upToMaxPrimaryQty: number | null;
  // What "Fill to max" adds: up to the maximum in whole display units, at least one; null when nothing is needed
  fillPrimaryQty: number | null;
  units: UnitRatioDto[];
};
