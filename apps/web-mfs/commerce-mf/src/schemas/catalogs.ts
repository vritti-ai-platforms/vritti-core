import type { CurrencyCode } from '@vritti/quantum-ui/currency';
import type { CurrencyAmount } from '@vritti/quantum-ui/format';
import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z, zodCurrencyField, zodNumericField } from '@vritti/quantum-ui/zod';
import type { PriceCalculation, PriceElementKind } from './pricing';
import type { PropertyType } from './properties';

export type DistributionChannelSelectSource = 'id' | 'name' | 'code';
export type DistributionChannelSelectSort = 'sortOrder';

const nameField = z.string({ error: 'Name is required' }).min(1, 'Name is required').max(255);

export interface CatalogData {
  id: string;
  salesOrganizationId: string;
  distributionChannelId: string;
  distributionChannelName: string;
  name: string;
  currencyCode: CurrencyCode;
  pricingSchemeId: string;
  pricingSchemeName: string;
  taxInclusive: boolean;
  isActive: boolean;
  listingCount: number;
  createdAt: string;
  updatedAt: string;
}
export type CatalogsTableResponse = TableResponse<CatalogData>;

export const createCatalogSchema = z.object({
  distributionChannelId: z.uuid('Channel is required'),
  name: nameField,
  pricingSchemeId: z.uuid('Pricing scheme is required'),
  taxInclusive: z.boolean(),
});
export const updateCatalogSchema = z.object({
  name: nameField,
  pricingSchemeId: z.uuid('Pricing scheme is required'),
  taxInclusive: z.boolean(),
});
export type CreateCatalogFormData = z.infer<typeof createCatalogSchema>;
export type UpdateCatalogFormData = z.infer<typeof updateCatalogSchema>;

// One property a listed variant shows, as cached on the variant: each value by its filter key and its label
export interface CatalogListingProperty {
  code: string;
  name: string;
  type: PropertyType;
  isVariant: boolean;
  sortOrder: number;
  values: { key: string; label: string }[];
}

export interface CatalogListingData {
  id: string;
  catalogId: string;
  offeringVariantId: string;
  code: string;
  offeringName: string;
  properties: CatalogListingProperty[];
  inventoryItemMrpId: string | null;
  mrp: CurrencyAmount | null;
  deliveringSiteId: string | null;
  deliveringSiteName: string | null;
  isActive: boolean;
  isSellable: boolean;
}
export type CatalogListingsTableResponse = TableResponse<CatalogListingData>;

export const addCatalogListingsSchema = z.object({
  offeringVariantIds: z.array(z.uuid()).min(1, 'Pick at least one variant'),
});
export const addCatalogCategoryListingsSchema = z.object({ categoryId: z.uuid('Category is required') });
export const setListingDeliveringSiteSchema = z.object({ deliveringSiteId: z.uuid().optional() });
export type AddCatalogListingsFormData = z.infer<typeof addCatalogListingsSchema>;
export type AddCatalogCategoryListingsFormData = z.infer<typeof addCatalogCategoryListingsSchema>;
export type SetListingDeliveringSiteFormData = z.infer<typeof setListingDeliveringSiteSchema>;

export interface CatalogPriceRecordData {
  id: string;
  catalogId: string;
  priceElementId: string;
  priceElementName: string;
  priceElementKind: PriceElementKind;
  priceElementCalculation: PriceCalculation;
  partyId: string | null;
  partyName: string | null;
  siteId: string | null;
  siteName: string | null;
  priceListId: string | null;
  priceListName: string | null;
  offeringVariantId: string | null;
  variantCode: string | null;
  offeringName: string | null;
  categoryId: string | null;
  categoryName: string | null;
  amount: CurrencyAmount | null;
  percent: number | null;
  validFrom: string;
  validTo: string | null;
}
export type CatalogPriceRecordsTableResponse = TableResponse<CatalogPriceRecordData>;

// Who a record is for and what it is for, each a choice the form makes before it shows the matching picker
export const PriceRecordWhoValues = {
  EVERYONE: 'EVERYONE',
  CUSTOMER: 'CUSTOMER',
  SITE: 'SITE',
  PRICE_LIST: 'PRICE_LIST',
} as const;
export type PriceRecordWho = (typeof PriceRecordWhoValues)[keyof typeof PriceRecordWhoValues];
export const PriceRecordWhatValues = { EVERYTHING: 'EVERYTHING', ITEM: 'ITEM', CATEGORY: 'CATEGORY' } as const;
export type PriceRecordWhat = (typeof PriceRecordWhatValues)[keyof typeof PriceRecordWhatValues];

export const priceRecordWhoOptions = [
  { value: PriceRecordWhoValues.EVERYONE, label: 'Everyone' },
  { value: PriceRecordWhoValues.CUSTOMER, label: 'One customer' },
  { value: PriceRecordWhoValues.SITE, label: 'One site' },
  { value: PriceRecordWhoValues.PRICE_LIST, label: 'One price list' },
];
export const priceRecordWhatOptions = [
  { value: PriceRecordWhatValues.EVERYTHING, label: 'Everything' },
  { value: PriceRecordWhatValues.ITEM, label: 'One item' },
  { value: PriceRecordWhatValues.CATEGORY, label: 'One category' },
];

const recordValueFields = {
  amount: zodCurrencyField({ optional: true }),
  percent: zodNumericField({ nullable: true, min: 0, minExclusive: true, max: 1000 }),
  validFrom: z.string({ error: 'Start date is required' }).min(1, 'Start date is required'),
  validTo: z.string().optional(),
};

export const createCatalogPriceRecordSchema = z
  .object({
    priceElementId: z.uuid('Price element is required'),
    who: z.enum(PriceRecordWhoValues),
    partyId: z.uuid().optional(),
    siteId: z.uuid().optional(),
    priceListId: z.uuid().optional(),
    what: z.enum(PriceRecordWhatValues),
    offeringVariantId: z.uuid().optional(),
    categoryId: z.uuid().optional(),
    ...recordValueFields,
  })
  .superRefine((data, context) => {
    const need = (
      field: 'partyId' | 'siteId' | 'priceListId' | 'offeringVariantId' | 'categoryId',
      message: string,
    ) => {
      if (!data[field]) context.addIssue({ code: 'custom', path: [field], message });
    };
    if (data.who === PriceRecordWhoValues.CUSTOMER) need('partyId', 'Customer is required');
    if (data.who === PriceRecordWhoValues.SITE) need('siteId', 'Site is required');
    if (data.who === PriceRecordWhoValues.PRICE_LIST) need('priceListId', 'Price list is required');
    if (data.what === PriceRecordWhatValues.ITEM) need('offeringVariantId', 'Item is required');
    if (data.what === PriceRecordWhatValues.CATEGORY) need('categoryId', 'Category is required');
    if (!data.amount?.value && data.percent === null) {
      context.addIssue({ code: 'custom', path: ['amount'], message: 'Enter an amount or a percent' });
    }
    if (data.validTo && data.validTo < data.validFrom) {
      context.addIssue({ code: 'custom', path: ['validTo'], message: 'Must be on or after the start date' });
    }
  });
export const updateCatalogPriceRecordSchema = z.object(recordValueFields).superRefine((data, context) => {
  if (!data.amount?.value && data.percent === null) {
    context.addIssue({ code: 'custom', path: ['amount'], message: 'Enter an amount or a percent' });
  }
  if (data.validTo && data.validTo < data.validFrom) {
    context.addIssue({ code: 'custom', path: ['validTo'], message: 'Must be on or after the start date' });
  }
});
export type CreateCatalogPriceRecordFormInput = z.input<typeof createCatalogPriceRecordSchema>;
export type CreateCatalogPriceRecordFormData = z.output<typeof createCatalogPriceRecordSchema>;
export type UpdateCatalogPriceRecordFormInput = z.input<typeof updateCatalogPriceRecordSchema>;
export type UpdateCatalogPriceRecordFormData = z.output<typeof updateCatalogPriceRecordSchema>;

export interface CatalogPriceRecordPayload {
  priceElementId: string;
  partyId?: string;
  siteId?: string;
  priceListId?: string;
  offeringVariantId?: string;
  categoryId?: string;
  amount?: CurrencyAmount;
  percent?: number;
  validFrom: string;
  validTo?: string;
}
export type CatalogPriceRecordUpdatePayload = Pick<
  CatalogPriceRecordPayload,
  'amount' | 'percent' | 'validFrom' | 'validTo'
>;

export interface PriceListMemberData {
  id: string;
  catalogId: string;
  priceListId: string;
  priceListName: string;
  partyId: string | null;
  partyName: string | null;
  siteId: string | null;
  siteName: string | null;
}
export type PriceListMembersTableResponse = TableResponse<PriceListMemberData>;

export const PriceListMemberKindValues = { CUSTOMER: 'CUSTOMER', SITE: 'SITE' } as const;
export type PriceListMemberKind = (typeof PriceListMemberKindValues)[keyof typeof PriceListMemberKindValues];
export const priceListMemberKindOptions = [
  { value: PriceListMemberKindValues.CUSTOMER, label: 'A customer' },
  { value: PriceListMemberKindValues.SITE, label: 'A site' },
];

export const addPriceListMemberSchema = z
  .object({
    priceListId: z.uuid('Price list is required'),
    kind: z.enum(PriceListMemberKindValues),
    partyId: z.uuid().optional(),
    siteId: z.uuid().optional(),
  })
  .superRefine((data, context) => {
    if (data.kind === PriceListMemberKindValues.CUSTOMER && !data.partyId) {
      context.addIssue({ code: 'custom', path: ['partyId'], message: 'Customer is required' });
    }
    if (data.kind === PriceListMemberKindValues.SITE && !data.siteId) {
      context.addIssue({ code: 'custom', path: ['siteId'], message: 'Site is required' });
    }
  });
export type AddPriceListMemberFormData = z.infer<typeof addPriceListMemberSchema>;
export interface PriceListMemberPayload {
  priceListId: string;
  partyId?: string;
  siteId?: string;
}

export interface CatalogCreated {
  id: string;
}
