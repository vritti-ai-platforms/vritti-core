import type { SupplierItemPriceInForceDto } from '@domain/supplier-item-prices/dto/entity/supplier-item-price-in-force.dto';

export class InternalCatalogPriceDto {
  supplyingSiteId: string;
  // What one unit costs from the site's catalog; null when it has no price, with why in the note
  price: SupplierItemPriceInForceDto | null;
  note: string | null;
}
