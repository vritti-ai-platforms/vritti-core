import type { CurrencyCode } from '@vritti/quantum-ui/currency';
import type { CurrencyAmount } from '@vritti/quantum-ui/format';
import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z, zodCurrencyField, zodNumericField } from '@vritti/quantum-ui/zod';
import {
  type PriceCalculation,
  type PriceElementKind,
  type PriceKeyField,
  PriceKeyFieldValues,
  type PriceScaleBasis,
  type PriceScaleType,
  PriceScaleTypeValues,
} from './pricing';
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

export interface CatalogPriceRecordScale {
  // Where the scale starts or ends: a quantity of the record's scale unit, or a value
  scaleQuantity: number | null;
  scaleValue: CurrencyAmount | null;
  amount: CurrencyAmount | null;
  percent: number | null;
}

export interface CatalogPriceRecordData {
  id: string;
  catalogId: string;
  priceElementId: string;
  priceElementName: string;
  priceElementKind: PriceElementKind;
  priceElementCalculation: PriceCalculation;
  priceElementScaleBasis: PriceScaleBasis;
  // How scales are read for this element; null when each record says so itself, in `scaleType`
  priceElementScaleType: PriceScaleType | null;
  // The fields the record is keyed by, in the fields' own order
  keyFields: PriceKeyField[];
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
  taxClassId: string | null;
  taxClassName: string | null;
  departureCountryCode: string | null;
  departureRegion: string | null;
  destinationCountryCode: string | null;
  destinationRegion: string | null;
  amount: CurrencyAmount | null;
  percent: number | null;
  // An amount is for `perQuantity` of the unit; a percent names no unit
  perQuantity: number;
  uomId: string | null;
  uomSymbol: string | null;
  // The unit the scales' quantities are in
  scaleUomId: string | null;
  scaleUomSymbol: string | null;
  scaleType: PriceScaleType | null;
  // By quantity, smallest first; the record's own value applies outside them
  scales: CatalogPriceRecordScale[];
  validFrom: string;
  validTo: string | null;
}
export type CatalogPriceRecordsTableResponse = TableResponse<CatalogPriceRecordData>;

export const MAX_PRICE_RECORD_SCALES = 20;

// A record's scales, one row per level: a quantity or a value, as the element is scaled, with the amount or the percent
// the element takes
const scalesField = z
  .array(
    z.object({
      scaleQuantity: zodNumericField({ nullable: true, min: 0, minExclusive: true }),
      scaleValue: zodCurrencyField({ optional: true }),
      amount: zodCurrencyField({ optional: true }),
      percent: zodNumericField({ nullable: true, min: 0, minExclusive: true, max: 1000 }),
    }),
  )
  .max(MAX_PRICE_RECORD_SCALES, `At most ${MAX_PRICE_RECORD_SCALES} scales`)
  .superRefine((scales, context) => {
    const seen = new Set<string>();
    scales.forEach((scale, index) => {
      const level = scale.scaleValue?.value ? `v${scale.scaleValue.value}` : scale.scaleQuantity;
      const field = scale.scaleValue?.value ? 'scaleValue' : 'scaleQuantity';
      if (level === null) {
        context.addIssue({ code: 'custom', path: [index, 'scaleQuantity'], message: 'Enter where the scale applies' });
        context.addIssue({ code: 'custom', path: [index, 'scaleValue'], message: 'Enter where the scale applies' });
      } else if (seen.has(String(level))) {
        context.addIssue({ code: 'custom', path: [index, field], message: 'Already used' });
      } else {
        seen.add(String(level));
      }
      if (!scale.amount?.value && scale.percent === null) {
        context.addIssue({ code: 'custom', path: [index, 'amount'], message: 'Enter an amount or a percent' });
      }
    });
  });

const recordValueFields = {
  amount: zodCurrencyField({ optional: true }),
  percent: zodNumericField({ nullable: true, min: 0, minExclusive: true, max: 1000 }),
  perQuantity: zodNumericField({ nullable: true, min: 0, minExclusive: true }),
  uomId: z.uuid().optional(),
  scaleUomId: z.uuid().optional(),
  scaleType: z.enum(PriceScaleTypeValues).optional(),
  scales: scalesField,
  validFrom: z.string({ error: 'Start date is required' }).min(1, 'Start date is required'),
  validTo: z.string().optional(),
};

// A record holds an amount or a percent over a period. Which units it needs follows its price element's calculation
// and scale basis, which the server checks
function refineRecordValue(
  data: { amount?: CurrencyAmount; percent: number | null; validFrom: string; validTo?: string },
  context: z.RefinementCtx,
) {
  if (!data.amount?.value && data.percent === null) {
    context.addIssue({ code: 'custom', path: ['amount'], message: 'Enter an amount or a percent' });
  }
  if (data.validTo && data.validTo < data.validFrom) {
    context.addIssue({ code: 'custom', path: ['validTo'], message: 'Must be on or after the start date' });
  }
}

export const createCatalogPriceRecordSchema = z
  .object({
    priceElementId: z.uuid('Price element is required'),
    // The fields the record is keyed by; each one named needs its value below
    keyFields: z.array(z.enum(PriceKeyFieldValues)),
    partyId: z.uuid().optional(),
    siteId: z.uuid().optional(),
    priceListId: z.uuid().optional(),
    offeringVariantId: z.uuid().optional(),
    categoryId: z.uuid().optional(),
    taxClassId: z.uuid().optional(),
    departureCountryCode: z.string().optional(),
    departureRegion: z.string().max(100).optional(),
    destinationCountryCode: z.string().optional(),
    destinationRegion: z.string().max(100).optional(),
    ...recordValueFields,
  })
  .superRefine((data, context) => {
    const need = (
      field:
        | 'partyId'
        | 'siteId'
        | 'priceListId'
        | 'offeringVariantId'
        | 'categoryId'
        | 'taxClassId'
        | 'departureCountryCode'
        | 'departureRegion'
        | 'destinationCountryCode'
        | 'destinationRegion',
      message: string,
    ) => {
      if (!data[field]) context.addIssue({ code: 'custom', path: [field], message });
    };
    const keyed = (field: PriceKeyField) => data.keyFields.includes(field);
    if (keyed(PriceKeyFieldValues.CUSTOMER)) need('partyId', 'Customer is required');
    if (keyed(PriceKeyFieldValues.SITE)) need('siteId', 'Site is required');
    if (keyed(PriceKeyFieldValues.PRICE_LIST)) need('priceListId', 'Price list is required');
    if (keyed(PriceKeyFieldValues.ITEM)) need('offeringVariantId', 'Item is required');
    if (keyed(PriceKeyFieldValues.CATEGORY)) need('categoryId', 'Category is required');
    if (keyed(PriceKeyFieldValues.ITEM_TAX_CLASS)) need('taxClassId', 'Tax class is required');
    if (keyed(PriceKeyFieldValues.DEPARTURE_COUNTRY)) need('departureCountryCode', 'Country is required');
    if (keyed(PriceKeyFieldValues.DEPARTURE_REGION)) need('departureRegion', 'Region is required');
    if (keyed(PriceKeyFieldValues.DESTINATION_COUNTRY)) need('destinationCountryCode', 'Country is required');
    if (keyed(PriceKeyFieldValues.DESTINATION_REGION)) need('destinationRegion', 'Region is required');
    refineRecordValue(data, context);
  });
export const updateCatalogPriceRecordSchema = z.object(recordValueFields).superRefine(refineRecordValue);
export type CreateCatalogPriceRecordFormInput = z.input<typeof createCatalogPriceRecordSchema>;
export type CreateCatalogPriceRecordFormData = z.output<typeof createCatalogPriceRecordSchema>;
export type UpdateCatalogPriceRecordFormInput = z.input<typeof updateCatalogPriceRecordSchema>;
export type UpdateCatalogPriceRecordFormData = z.output<typeof updateCatalogPriceRecordSchema>;

export interface CatalogPriceRecordScalePayload {
  scaleQuantity?: number;
  scaleValue?: CurrencyAmount;
  amount?: CurrencyAmount;
  percent?: number;
}

export interface CatalogPriceRecordPayload {
  priceElementId: string;
  partyId?: string;
  siteId?: string;
  priceListId?: string;
  offeringVariantId?: string;
  categoryId?: string;
  taxClassId?: string;
  departureCountryCode?: string;
  departureRegion?: string;
  destinationCountryCode?: string;
  destinationRegion?: string;
  amount?: CurrencyAmount;
  percent?: number;
  uomId?: string;
  perQuantity?: number;
  scaleUomId?: string;
  scaleType?: PriceScaleType;
  scales: CatalogPriceRecordScalePayload[];
  validFrom: string;
  validTo?: string;
}
export type CatalogPriceRecordUpdatePayload = Pick<
  CatalogPriceRecordPayload,
  'amount' | 'percent' | 'uomId' | 'perQuantity' | 'scaleUomId' | 'scaleType' | 'scales' | 'validFrom' | 'validTo'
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
