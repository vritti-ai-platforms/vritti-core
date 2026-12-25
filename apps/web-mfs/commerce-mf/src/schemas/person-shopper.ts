// A product a person saved in one storefront; each storefront prices from its own channel's catalog, so no price here
export interface PersonWishlistRow {
  id: string;
  appId: string;
  offeringVariantId: string;
  name: string;
  code: string;
  createdAt: string;
}
