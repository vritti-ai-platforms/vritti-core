import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type { SupplierPriceSource } from '@/db/schema';
import { ContentPriceViewDto } from '../../../uom-conversions/dto/entity/content-price-view.dto';
import type { PriceSpan } from '../../price-timeline';
import type { PriceWithScalesRow } from '../../repositories/supplier-item-prices.repository';
import { PriceScaleViewDto } from './supplier-item-price.dto';

// A stretch of days one price is the one a line pays: the most specific in force then
export class PriceTimelineSpanDto {
  priceId: string;
  from: string;
  to: string | null;
  unitPrice: CurrencyAmountDto;
  // What the price charges for the content, null for a price of the goods themselves
  contentPrice: ContentPriceViewDto | null;
  schemeBuyQty: number | null;
  schemeFreeQty: number | null;
  // The price's quantity breaks, lowest quantity first
  scales: PriceScaleViewDto[];
  // Whether the price is the site's own (else the one for all its sites) and the MRP's own (else the one for any MRP)
  isSiteOwn: boolean;
  isMrpOwn: boolean;
  source: SupplierPriceSource;
  validFrom: string;
  validTo: string | null;
  // The price's own MRP and site (null: any MRP, every site), and the quotation that posted it, through which alone it
  // then changes
  mrpId: string | null;
  siteId: string | null;
  quotationId: string | null;

  static from(span: PriceSpan, price: PriceWithScalesRow): PriceTimelineSpanDto {
    const dto = new PriceTimelineSpanDto();
    dto.priceId = span.priceId;
    dto.from = span.from;
    dto.to = span.to;
    dto.unitPrice = CurrencyAmountDto.from(price.unitPrice, price.currencyCode);
    dto.contentPrice = ContentPriceViewDto.from(price, price.currencyCode);
    dto.schemeBuyQty = price.schemeBuyQty;
    dto.schemeFreeQty = price.schemeFreeQty;
    dto.scales = price.scales.map((scale) => PriceScaleViewDto.from(scale, price.currencyCode));
    dto.isSiteOwn = price.siteId !== null;
    dto.isMrpOwn = price.mrpId !== null;
    dto.source = price.source;
    dto.validFrom = price.validFrom;
    dto.validTo = price.validTo;
    dto.mrpId = price.mrpId;
    dto.siteId = price.siteId;
    dto.quotationId = price.quotationId;
    return dto;
  }
}

// A supplier item's price line at a site — for one MRP, or for any — with the prices it pays over time
export class PriceTimelineRowDto {
  // Unique per row: the supplier item, and the MRP when the table shows one row per MRP
  key: string;
  supplierItemId: string;
  inventoryItemId: string;
  inventoryItemName: string;
  supplierId: string;
  supplierName: string;
  supplierCode: string;
  supplierItemCode: string | null;
  uomId: string;
  uomSymbol: string;
  // The MRP the row is for when the table shows one row per MRP; null for the price for any MRP
  mrpId: string | null;
  mrp: CurrencyAmountDto | null;
  // The price the line pays on the table's as-of day
  priceOnAsOf: CurrencyAmountDto | null;
  spans: PriceTimelineSpanDto[];
}
