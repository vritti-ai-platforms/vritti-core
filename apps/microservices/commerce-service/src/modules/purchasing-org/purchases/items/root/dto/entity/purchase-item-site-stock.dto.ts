import type { SiteItemStockDto } from '@domain/inventory-item-sites/dto/entity/item-site-stock.dto';
import type { SiteStockDisplayDto } from '@/modules/site/inventory-items/root/dto/entity/site-stock-display.dto';

// The item's stock at the purchase's site; requestedPrimaryQty and the display are what other purchases still request,
// with what this purchase still requests set apart
export type PurchaseItemSiteStockDto = Omit<SiteItemStockDto, 'displayUnitRatios'> & {
  display: SiteStockDisplayDto;
  thisPurchasePrimaryQty: number;
};
