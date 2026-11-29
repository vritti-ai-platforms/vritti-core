import type { CurrencyCode, CurrencyValue } from '@vritti/quantum-ui/currency';
import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z, zodCurrencyCode, zodCurrencyField } from '@vritti/quantum-ui/zod';
import type { VariantFacet } from './variant-facets';

export const createCatalogSchema = z.object({
  name: z.string().min(1, 'Name is required').max(255, 'Name must be at most 255 characters'),
  taxInclusive: z.boolean(),
});

export const updateCatalogSchema = z.object({
  name: z.string().min(1, 'Name is required').max(255).optional(),
  taxInclusive: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

export type CreateCatalogFormData = z.infer<typeof createCatalogSchema>;
export type UpdateCatalogFormData = z.infer<typeof updateCatalogSchema>;

export const addCatalogListingSchema = z.object({
  offeringVariantId: z.uuid('Variant is required'),
  inventoryItemMrpId: z.uuid().nullable().optional(),
  price: zodCurrencyField({ positive: true, optional: true }).optional(),
});

export type AddCatalogListingItem = z.infer<typeof addCatalogListingSchema>;

// The offering only decides which variants may be chosen — it is not submitted
export const addCatalogListingFormSchema = addCatalogListingSchema.extend({
  offeringId: z.uuid('Offering is required'),
  offeringVariantId: z.uuid('Variant is required'),
});

export type AddCatalogListingFormShape = z.infer<typeof addCatalogListingFormSchema>;

// One row of the page: a variant, the MRPs it is being listed at, and a price slot for each of them.
// An empty mrpIds means one listing covering any batch, which is what `rows` then holds a single entry for.
export const addCatalogListingVariantSchema = z.object({
  offeringVariantId: z.uuid(),
  mrpIds: z.array(z.uuid()),
  rows: z
    .array(
      z.object({
        inventoryItemMrpId: z.uuid().nullable(),
        price: zodCurrencyField({ positive: true, optional: true }).optional(),
      }),
    )
    .min(1),
});

// Only the last step of the Add Listings wizard is a form. The offering, the variants and the currency are
// choices the steps before it made — they decide which rows exist here, and are never submitted themselves.
export const catalogListingPricesFormSchema = z.object({
  variants: z.array(addCatalogListingVariantSchema).min(1, 'Pick at least one variant'),
});

export type CatalogListingPricesFormShape = z.infer<typeof catalogListingPricesFormSchema>;

export const setCatalogListingPriceSchema = z.object({
  price: zodCurrencyField({ positive: true }),
});

export type SetCatalogListingPriceFormData = z.infer<typeof setCatalogListingPriceSchema>;

export const bulkSetListingPriceSchema = z.object({
  currencyCode: zodCurrencyCode('Currency is required'),
  price: zodCurrencyField({ positive: true }),
});

export type BulkSetListingPriceFormData = z.infer<typeof bulkSetListingPriceSchema>;

export const bulkClearListingPricesSchema = z.object({
  currencyCodes: z.array(zodCurrencyCode()).min(1, 'Choose at least one currency'),
});

export type BulkClearListingPricesFormData = z.infer<typeof bulkClearListingPricesSchema>;

export const addCatalogCurrencySchema = z.object({
  currencyCode: zodCurrencyCode('Currency is required'),
});

export type AddCatalogCurrencyFormData = z.infer<typeof addCatalogCurrencySchema>;

export type CatalogOwnerScope = 'ORG' | 'LE' | 'SITE';

// How many rows each tab of a catalog's detail page lists
export interface CatalogCounts {
  channelCount: number;
  listingCount: number;
  currencyCount: number;
}

export interface CatalogData {
  id: string;
  name: string;
  legalEntityId: string | null;
  siteId: string | null;
  ownerScope: CatalogOwnerScope;
  ownerName: string;
  taxInclusive: boolean;
  isActive: boolean;
  listingCount: number;
  channelCount: number;
  canEdit: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CatalogListingPriceData {
  id: string;
  legalEntityId: string | null;
  siteId: string | null;
  ownerScope: CatalogOwnerScope;
  ownerName: string;
  canEdit: boolean;
  price: CurrencyValue;
}

export interface CatalogListingData {
  id: string;
  code: string;
  offeringName: string;
  dimensions: VariantFacet[];
  isActive: boolean;
  availability: string;
  channelCount: number;
  currencyCount: number;
  legalEntityId: string | null;
  siteId: string | null;
  ownerScope: CatalogOwnerScope;
  ownerName: string;
  canDelete: boolean;
  mrp: CurrencyValue | null;
  excludedChannelIds: string[];
  prices: CatalogListingPriceData[];
}

export interface CatalogCurrencyData {
  currencyCode: CurrencyCode;
  pricedCount: number;
  listingCount: number;
}

export type CatalogsTableResponse = TableResponse<CatalogData>;
export type CatalogListingsTableResponse = TableResponse<CatalogListingData>;

export type CatalogSelectSource = 'id' | 'name';

export type CatalogSelectSort = 'name';
