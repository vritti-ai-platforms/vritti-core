import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type { VariantFacet } from '@/db/schema';

// A saved product as the wishlist holds it
export interface WishlistLineRow {
  id: string;
  appId: string;
  offeringVariantId: string;
  code: string;
  offeringName: string;
  dimensions: VariantFacet[];
  attributes: VariantFacet[];
  createdAt: Date;
}

// What the catalog says about a saved product: where it is listed, whether it may sell, and its price when it has one
export type WishlistLinePrice =
  | { listed: false }
  | { listed: true; catalogListingId: string; isSellable: boolean; unitPrice: bigint | null; currencyCode: string };

export type WishlistItemRow = WishlistLineRow & { price: WishlistLinePrice };

export class WishlistItemDto {
  id: string;
  catalogListingId: string | null;
  // What a storefront joins its own product page on — see `CartItemDto` for why the variant
  offeringVariantId: string;
  name: string;
  code: string;
  dimensions: VariantFacet[];
  attributes: VariantFacet[];
  price: CurrencyAmountDto | null;
  // Whether it can still be bought
  isAvailable: boolean;
  createdAt: string;

  static from(row: WishlistItemRow): WishlistItemDto {
    const dto = new WishlistItemDto();
    dto.id = row.id;
    dto.catalogListingId = row.price.listed ? row.price.catalogListingId : null;
    dto.offeringVariantId = row.offeringVariantId;
    dto.name = row.offeringName;
    dto.dimensions = row.dimensions;
    dto.attributes = row.attributes;
    dto.code = row.code;
    dto.price =
      row.price.listed && row.price.unitPrice !== null
        ? CurrencyAmountDto.from(row.price.unitPrice, row.price.currencyCode)
        : null;
    dto.isAvailable = row.price.listed && row.price.isSellable && row.price.unitPrice !== null;
    dto.createdAt = row.createdAt.toISOString();
    return dto;
  }
}

export class WishlistAddResultDto {
  // True when the row was already there, so the caller can say so rather than claiming a save
  alreadyExists: boolean;
  wishlistItems: WishlistItemDto[];

  static from(alreadyExists: boolean, wishlistItems: WishlistItemDto[]): WishlistAddResultDto {
    const dto = new WishlistAddResultDto();
    dto.alreadyExists = alreadyExists;
    dto.wishlistItems = wishlistItems;
    return dto;
  }
}

// A saved product as staff see it on a person's record: what was saved and in which storefront, without a price —
// each storefront prices from its own channel's catalog
export class SavedItemDto {
  id: string;
  appId: string;
  offeringVariantId: string;
  name: string;
  code: string;
  dimensions: VariantFacet[];
  attributes: VariantFacet[];
  createdAt: string;

  static from(row: WishlistLineRow): SavedItemDto {
    const dto = new SavedItemDto();
    dto.id = row.id;
    dto.appId = row.appId;
    dto.offeringVariantId = row.offeringVariantId;
    dto.name = row.offeringName;
    dto.code = row.code;
    dto.dimensions = row.dimensions;
    dto.attributes = row.attributes;
    dto.createdAt = row.createdAt.toISOString();
    return dto;
  }
}
