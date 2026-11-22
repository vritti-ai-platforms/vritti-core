import type { DisplayUomQuantityDto } from '@domain/uom-conversions/dto/entity/display-uom-quantity.dto';
import type { UnitRatioDto } from '@domain/uom-conversions/dto/entity/unit-ratio.dto';
import type { SiteStockDisplayDto } from '@/modules/site/inventory-items/root/dto/entity/site-stock-display.dto';
import type { SiteStockTableRowDto } from '@/modules/site/inventory-items/root/dto/entity/site-stock-table-row.dto';

// The stock and levels in the item's display unit, with what is on order and up to the maximum
export type PurchaseItemCandidateDisplayDto = SiteStockDisplayDto &
  Record<'onPo' | 'requested' | 'onOrder' | 'upToMax', DisplayUomQuantityDto | null>;

// An item the purchase's site carries that the purchase does not hold yet: its stock there as the site stock table
// shows it, what is already on order for it, how much reaches its maximum, and the units its quantity can be entered in
export type PurchaseItemCandidateRowDto = Omit<SiteStockTableRowDto, 'display'> & {
  display: PurchaseItemCandidateDisplayDto;
  // Open on POs at the site, not yet received
  onPoPrimaryQty: number;
  // Still to be ordered on the site's Open purchases
  requestedPrimaryQty: number;
  onOrderPrimaryQty: number;
  // Maximum stock less on hand and on order, never below 0; null without stock levels
  upToMaxPrimaryQty: number | null;
  // What "Fill to max" adds: up to the maximum in whole display units, at least one; null when nothing is needed
  fillPrimaryQty: number | null;
  units: UnitRatioDto[];
};
