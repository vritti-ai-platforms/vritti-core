import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type { InventoryItemSite, PriceControl } from '@/db/schema';

export class ItemValuationDto {
  inventoryItemId: string;
  siteId: string;
  priceControl: PriceControl;
  // What one stock unit is worth at the site; null until the item is first received or priced by hand
  valuationPrice: CurrencyAmountDto | null;

  static from(siteItem: InventoryItemSite, leCurrencyCode: string): ItemValuationDto {
    const dto = new ItemValuationDto();
    dto.inventoryItemId = siteItem.inventoryItemId;
    dto.siteId = siteItem.siteId;
    dto.priceControl = siteItem.priceControl;
    dto.valuationPrice = CurrencyAmountDto.from(siteItem.valuationPrice, leCurrencyCode);
    return dto;
  }
}
