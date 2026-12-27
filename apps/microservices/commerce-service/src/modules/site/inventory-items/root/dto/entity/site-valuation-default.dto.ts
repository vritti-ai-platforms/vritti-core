import type { PriceControl } from '@/db/schema';

export class SiteValuationDefaultDto {
  // The price control an item added to the site starts with unless another is asked for
  defaultPriceControl: PriceControl;
}
