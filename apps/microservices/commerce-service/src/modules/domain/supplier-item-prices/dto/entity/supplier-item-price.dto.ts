import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type { SupplierItemPrice, SupplierPriceScale, SupplierPriceSource } from '@/db/schema';
import { ContentPriceViewDto } from '../../../uom-conversions/dto/entity/content-price-view.dto';

export const PriceValidityValues = {
  IN_FORCE: 'IN_FORCE',
  SCHEDULED: 'SCHEDULED',
  ENDED: 'ENDED',
} as const;

export const PriceAppliesToValues = {
  EVERY_SITE: 'EVERY_SITE',
  ONE_SITE: 'ONE_SITE',
} as const;

// One quantity break of a price as it is shown: the unit price from this much of the supplier item's unit up
export class PriceScaleViewDto {
  fromQty: number;
  unitPrice: CurrencyAmountDto;
  // What the content costs from this quantity up, for a price agreed for the content; else null
  contentUnitPrice: CurrencyAmountDto | null;

  static from(scale: SupplierPriceScale, currencyCode: string): PriceScaleViewDto {
    const dto = new PriceScaleViewDto();
    dto.fromQty = scale.fromQty;
    dto.unitPrice = CurrencyAmountDto.from(BigInt(scale.unitPrice), currencyCode);
    dto.contentUnitPrice =
      scale.contentUnitPrice === null ? null : CurrencyAmountDto.from(BigInt(scale.contentUnitPrice), currencyCode);
    return dto;
  }
}

export class SupplierItemPriceDto {
  id: string;
  supplierItemId: string;
  purchasingOrganizationId: string;
  siteId: string | null;
  unitPrice: CurrencyAmountDto;
  // What the price charges for the content, null for a price of the goods themselves
  contentPrice: ContentPriceViewDto | null;
  mrpId: string | null;
  mrp: CurrencyAmountDto | null;
  schemeBuyQty: number | null;
  schemeFreeQty: number | null;
  // The price's quantity breaks, lowest quantity first
  scales: PriceScaleViewDto[];
  validFrom: string;
  validTo: string | null;
  source: SupplierPriceSource;
  quotationId: string | null;
  note: string | null;
  createdAt: string;

  // Maps a SupplierItemPrice entity to a SupplierItemPriceDto using the parent item's currency
  static from(
    entity: SupplierItemPrice & {
      mrpAmount?: bigint | null;
      contentUomSymbol: string | null;
      scales: SupplierPriceScale[];
    },
  ): SupplierItemPriceDto {
    const dto = new SupplierItemPriceDto();
    dto.id = entity.id;
    dto.supplierItemId = entity.supplierItemId;
    dto.purchasingOrganizationId = entity.purchasingOrganizationId;
    dto.siteId = entity.siteId ?? null;
    dto.unitPrice = CurrencyAmountDto.from(entity.unitPrice, entity.currencyCode);
    dto.contentPrice = ContentPriceViewDto.from(entity, entity.currencyCode);
    dto.mrpId = entity.mrpId ?? null;
    dto.mrp = entity.mrpAmount != null ? CurrencyAmountDto.from(entity.mrpAmount, entity.currencyCode) : null;
    dto.schemeBuyQty = entity.schemeBuyQty ?? null;
    dto.schemeFreeQty = entity.schemeFreeQty ?? null;
    dto.scales = entity.scales.map((scale) => PriceScaleViewDto.from(scale, entity.currencyCode));
    dto.validFrom = entity.validFrom;
    dto.validTo = entity.validTo ?? null;
    dto.source = entity.source;
    dto.quotationId = entity.quotationId ?? null;
    dto.note = entity.note ?? null;
    dto.createdAt = entity.createdAt.toISOString();
    return dto;
  }
}
