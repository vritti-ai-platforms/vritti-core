import type { PriceControl } from '@/db/schema';

export class ValuationDefaultDto {
  // The price control an item added to a site starts with unless another is asked for
  defaultPriceControl: PriceControl;
}
