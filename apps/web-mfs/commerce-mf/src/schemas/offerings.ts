import type { CurrencyAmount } from '@vritti/quantum-ui/format';
import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z, zodCodeField, zodCurrencyField, zodNumericField } from '@vritti/quantum-ui/zod';
import type { InventoryItemType, InventoryPickStrategy, InventoryTracking } from '@/schemas/inventory-items';
import { type PropertyType, PropertyTypeValues } from './properties';

export const FULFILMENT_TYPES = ['STOCK', 'ASSEMBLY', 'COMPOSITE', 'SERVICE'] as const;
export type FulfilmentType = (typeof FULFILMENT_TYPES)[number];

// What each type means at picking, and what its bill of materials must contain

export const FULFILMENT_TYPE_META: Record<
  FulfilmentType,
  {
    label: string;
    description: string;
    minBomLines: number;
    maxBomLines: number;
    hasInventoryCounterpart: boolean;
  }
> = {
  STOCK: {
    label: 'Stock',
    description: 'Resolves to one stocked item — bought, or produced in advance',
    minBomLines: 1,
    maxBomLines: 1,
    hasInventoryCounterpart: true,
  },
  ASSEMBLY: {
    label: 'Assembly',
    description: 'Made to order — components are consumed and transformed at the point of sale',
    minBomLines: 1,
    maxBomLines: Number.POSITIVE_INFINITY,
    hasInventoryCounterpart: false,
  },
  COMPOSITE: {
    label: 'Composite',
    description: 'Bundled at fulfilment — components stay identifiable, nothing is transformed',
    minBomLines: 1,
    maxBomLines: Number.POSITIVE_INFINITY,
    hasInventoryCounterpart: false,
  },
  SERVICE: {
    label: 'Service',
    description: 'Nothing physical is stocked; components are optional for what it consumes',
    minBomLines: 0,
    maxBomLines: Number.POSITIVE_INFINITY,
    hasInventoryCounterpart: false,
  },
};

// A code becomes a segment of every derived variant code, so it is lowercase-kebab.
export function toCode(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export const createOfferingSchema = z.object({
  code: zodCodeField({ max: 50 }),
  name: z.string().min(1, 'Name is required').max(255, 'Name cannot exceed 255 characters'),
  description: z.string().max(2000, 'Description cannot exceed 2000 characters'),
  categoryId: z.uuid().nullable(),
  fulfilmentType: z.enum(FULFILMENT_TYPES),
  taxClassId: z.uuid('Tax class is required'),
});

export const updateOfferingSchema = z.object({
  code: zodCodeField({ max: 50 }),
  name: z.string().min(1, 'Name is required').max(255, 'Name cannot exceed 255 characters'),
  description: z.string().max(2000, 'Description cannot exceed 2000 characters'),
  categoryId: z.uuid().nullable(),
});

export const setTaxClassSchema = z.object({
  taxClassId: z.uuid('Tax class is required'),
});

export type OfferingSelectSource = 'id' | 'name' | 'code';

export type OfferingSelectSort = 'name' | 'code';

export type OfferingVariantSelectSource = 'id' | 'code' | 'name';

export type OfferingVariantSelectSort = 'name' | 'code';

export interface OfferingVariantSelectFields {
  facets: string | null;
}

export type CreateOfferingFormData = z.infer<typeof createOfferingSchema>;
export type UpdateOfferingFormData = z.infer<typeof updateOfferingSchema>;
export type SetTaxClassFormData = z.infer<typeof setTaxClassSchema>;

// How many rows each tab of an offering's detail page lists
export interface OfferingCounts {
  variantOptionCount: number;
  variantCount: number;
}

export interface OfferingData {
  id: string;
  code: string;
  name: string;
  description: string | null;
  categoryId: string | null;
  fulfilmentType: FulfilmentType;
  taxClassId: string;
  isActive: boolean;
  variantOptionCount: number;
  variantCount: number;
  variantsFollowingTaxClassCount: number;
  variantsMissingBomCount: number;
  canMarkActive: boolean;
  canDelete: boolean;
  createdAt: string;
  updatedAt: string;
}

export type OfferingTableRow = Omit<OfferingData, 'variantsFollowingTaxClassCount' | 'variantsMissingBomCount'>;
export type OfferingsTableResponse = TableResponse<OfferingTableRow>;
export type OfferingVariantsTableResponse = TableResponse<OfferingVariantData>;

export interface VariantValueRefData {
  propertyId: string;
  propertyName: string;
  valueId: string | null;
  value: string;
  valueCode: string | null;
}

export interface VariantBomData {
  lines: BomLineData[];
  suggestion: { id: string; name: string } | null;
}

export interface BomLineData {
  id: string;
  variantId: string;
  inventoryItemId: string;
  inventoryItemName: string;
  inventoryItemSku: string;
  quantity: number;
  uomId: string;
  uomName: string;
  sortOrder: number;
}

// How many rows each tab of a variant's detail page lists
export interface OfferingVariantCounts {
  bomLineCount: number;
}

// What creating a variant's inventory item returns
export interface CreatedVariantInventoryItem {
  inventoryItemId: string;
  sku: string;
}

export interface OfferingVariantData {
  id: string;
  offeringId: string;
  code: string;
  externalSku: string | null;
  name: string;
  salesUomId: string;
  salesUomName: string;
  isActive: boolean;
  isOfferingActive: boolean;
  sortOrder: number;
  values: VariantValueRefData[];
  propertyValues: VariantValueRefData[];
  bomLineCount: number;
  canMarkActive: boolean;
  canDelete: boolean;
  taxClassId: string;
  taxClassName: string;
  isTaxClassOverridden: boolean;
  // The MRP of one sales unit, and the item MRP it was worked out from; that is null for an amount entered by hand
  inventoryItemMrpId: string | null;
  mrp: CurrencyAmount | null;
  fulfilmentType: FulfilmentType;
  isFulfilmentOverridden: boolean;

  createdAt: string;
  updatedAt: string;
}

export interface CreateOfferingData {
  code: string;
  name: string;
  description: string | null;
  categoryId: string | null;
  fulfilmentType: FulfilmentType;
  taxClassId: string;
}

export interface CombinationAxisData {
  propertyId: string;
  valueIds: string[];
}

export interface PreviewCombinationsData {
  offeringId: string;
  axes: CombinationAxisData[];
}

export interface VariantCombinationData {
  valueIds: string[];
  code: string;
  name: string;
  labels: string;
  exists: boolean;
}

export interface VariantCombinationsData {
  combinations: VariantCombinationData[];
  total: number;
  existingCount: number;
}

export interface UpdateVariantData {
  name?: string;
  externalSku?: string | null;
  isActive?: boolean;
  // For a variant made of one item: one of that item's MRPs. Null clears the variant's MRP
  inventoryItemMrpId?: string | null;
  // For a variant made of several items: the MRP of one sales unit, entered by hand. Null clears the variant's MRP
  mrp?: CurrencyAmount | null;
}

export const variantMrpSchema = z.object({
  inventoryItemMrpId: z.uuid().optional(),
  mrp: zodCurrencyField({ optional: true }),
});
export type VariantMrpFormData = z.infer<typeof variantMrpSchema>;

export interface CreateVariantData {
  offeringId: string;
  salesUomId: string;
  valueIds: string[];
  externalSku?: string | null;
}

export interface SetOfferingTaxClassData {
  id: string;
  taxClassId: string;
}

export interface SetVariantTaxClassData {
  variantId: string;
  taxClassId: string;
}

export interface SetOfferingFulfilmentData {
  id: string;
  fulfilmentType: FulfilmentType;
}

export interface SetVariantFulfilmentData {
  variantId: string;
  fulfilmentType: FulfilmentType;
}

export interface GenerateVariantsData {
  offeringId: string;
  salesUomId: string;
  combinations: { valueIds: string[] }[];
}

export interface CreateVariantInventoryItemData {
  variantId: string;
  name: string;
  type: InventoryItemType;
  tracking: InventoryTracking;
  pickStrategy?: InventoryPickStrategy;
  categoryId: string;
  uomId: string;
  description?: string | null;
  commodityCode?: string | null;
}

export interface AddBomLineData {
  variantId: string;
  inventoryItemId: string;
  quantity: number;
  uomId: string;
}

export interface UpdateBomLineData {
  variantId: string;
  lineId: string;
  quantity?: number;
  uomId?: string;
}

export interface DeleteBomLineData {
  variantId: string;
  lineId: string;
}

export const editBomLineSchema = z.object({
  quantity: zodNumericField({ required: 'Quantity is required', positive: true }),
  uomId: z.uuid('Unit is required'),
});

// Which item a line names is fixed once it exists, so only adding asks for it
export const addBomLineSchema = editBomLineSchema.extend({
  inventoryItemId: z.uuid('Item is required'),
});

export type AddBomLineFormData = z.infer<typeof addBomLineSchema>;
export type EditBomLineFormData = z.infer<typeof editBomLineSchema>;

export const OfferingPropertySourceValues = {
  CATEGORY: 'CATEGORY',
  OFFERING: 'OFFERING',
} as const;
export type OfferingPropertySource = (typeof OfferingPropertySourceValues)[keyof typeof OfferingPropertySourceValues];

export interface OfferingPropertyValueData {
  id: string;
  valueId: string | null;
  code: string | null;
  value: string;
  numberValue: string | null;
  uomId: string | null;
  uomSymbol: string | null;
  allowedNumberId: string | null;
  booleanValue: boolean | null;
  dateValue: string | null;
  variantCount: number;
}

export interface OfferingPropertyData {
  propertyId: string;
  code: string;
  name: string;
  type: PropertyType;
  uomDimensionId: string | null;
  decimalPlaces: number | null;
  isMultiValued: boolean;
  allowsOtherValues: boolean;
  allowedNumberCount: number;
  trueLabel: string | null;
  falseLabel: string | null;
  isPropertyActive: boolean;
  source: OfferingPropertySource;
  categoryName: string | null;
  isVariant: boolean;
  values: OfferingPropertyValueData[];
  canRemove: boolean;
}

export interface PropertyValueEntries {
  valueIds?: string[];
  allowedNumberIds?: string[];
  numbers?: { number: string; uomId?: string }[];
  dates?: string[];
  booleans?: boolean[];
  text?: string | null;
}

export interface AddOfferingPropertyData {
  offeringId: string;
  propertyId: string;
}

export interface SetOfferingPropertyValuesData extends PropertyValueEntries {
  offeringId: string;
  propertyId: string;
}

export interface SetOfferingPropertyVariantData {
  offeringId: string;
  propertyId: string;
  isVariant: boolean;
}

export interface ReorderOfferingVariantOptionsData {
  offeringId: string;
  propertyIds: string[];
}

export interface RemoveOfferingPropertyData {
  offeringId: string;
  propertyId: string;
}

export interface SetVariantPropertyValuesData extends PropertyValueEntries {
  variantId: string;
  propertyId: string;
}

export interface BulkSetVariantsPropertyValuesData extends PropertyValueEntries {
  offeringId: string;
  ids: string[];
  propertyId: string;
}

export const addOfferingPropertySchema = z.object({
  propertyId: z.uuid('Property is required'),
});
export type AddOfferingPropertyFormData = z.infer<typeof addOfferingPropertySchema>;

const numberEntrySchema = z.object({
  number: z
    .string({ error: 'Enter a number' })
    .trim()
    .regex(/^-?\d+(\.\d+)?$/, 'Enter a number'),
  uomId: z.uuid('Unit is required').optional(),
});

export const BooleanChoiceValues = { YES: 'true', NO: 'false' } as const;
export type BooleanChoice = (typeof BooleanChoiceValues)[keyof typeof BooleanChoiceValues];

// What the values form needs to know of the property it is for
export interface ValuedPropertyShape {
  type: PropertyType;
  uomDimensionId: string | null;
  takesSeveral: boolean;
  offersNumbers: boolean;
  allowsOtherValues: boolean;
}

// Builds the form schema for entering what an offering or a variant holds for one property; a property an offering's
// variants are made from, or one that holds several values, takes a list
export function buildPropertyValuesSchema(property: ValuedPropertyShape) {
  if (property.type === PropertyTypeValues.TEXT) return z.object({ text: z.string().max(5000) });
  if (property.type === PropertyTypeValues.NUMBER) {
    const entry =
      property.uomDimensionId === null ? numberEntrySchema.omit({ uomId: true }) : numberEntrySchema.required();
    return z.object({
      numbers: z.array(entry),
      allowedNumberIds: z.array(z.uuid()).optional(),
      allowedNumberId: z.uuid().optional(),
    });
  }
  if (property.type === PropertyTypeValues.DATE) {
    return z.object({ dates: z.array(z.object({ date: z.iso.date('Enter a date') })) });
  }
  if (property.type === PropertyTypeValues.BOOLEAN) {
    return property.takesSeveral
      ? z.object({ booleans: z.array(z.enum(BooleanChoiceValues)) })
      : z.object({ boolean: z.enum(BooleanChoiceValues).optional() });
  }
  return property.takesSeveral ? z.object({ valueIds: z.array(z.uuid()) }) : z.object({ valueId: z.uuid().optional() });
}

export interface PropertyValuesFormData {
  text?: string;
  numbers?: { number: string; uomId?: string }[];
  allowedNumberIds?: string[];
  allowedNumberId?: string;
  dates?: { date: string }[];
  boolean?: BooleanChoice;
  booleans?: BooleanChoice[];
  valueIds?: string[];
  valueId?: string;
}

type HeldValue = Pick<
  OfferingPropertyValueData,
  'valueId' | 'value' | 'numberValue' | 'uomId' | 'allowedNumberId' | 'booleanValue' | 'dateValue'
>;

// Returns the form's starting values from what is held for the property today; a held number the property offers
// starts in the picker, any other in a typed row
export function toPropertyValuesForm(property: ValuedPropertyShape, held: HeldValue[]): PropertyValuesFormData {
  if (property.type === PropertyTypeValues.TEXT) return { text: held.length > 0 ? held[0].value : '' };
  if (property.type === PropertyTypeValues.NUMBER) {
    const picked = property.offersNumbers
      ? held.flatMap((entry) => (entry.allowedNumberId === null ? [] : [entry.allowedNumberId]))
      : [];
    const typed = held.filter((entry) => !property.offersNumbers || entry.allowedNumberId === null);
    return {
      numbers: typed.flatMap((entry) =>
        entry.numberValue === null
          ? []
          : [{ number: entry.numberValue, ...(entry.uomId !== null && { uomId: entry.uomId }) }],
      ),
      ...(property.takesSeveral ? { allowedNumberIds: picked } : { allowedNumberId: picked[0] }),
    };
  }
  if (property.type === PropertyTypeValues.DATE) {
    return { dates: held.flatMap((entry) => (entry.dateValue === null ? [] : [{ date: entry.dateValue }])) };
  }
  if (property.type === PropertyTypeValues.BOOLEAN) {
    const choices = held.flatMap((entry): BooleanChoice[] =>
      entry.booleanValue === null ? [] : [entry.booleanValue ? BooleanChoiceValues.YES : BooleanChoiceValues.NO],
    );
    return property.takesSeveral ? { booleans: choices } : { boolean: choices[0] };
  }
  const valueIds = held.flatMap((entry) => (entry.valueId === null ? [] : [entry.valueId]));
  return property.takesSeveral ? { valueIds } : { valueId: valueIds[0] };
}

// Shapes the entered values as the request takes them
export function toPropertyValueEntries(data: PropertyValuesFormData): PropertyValueEntries {
  if (data.text !== undefined) return { text: data.text === '' ? null : data.text };
  if (data.numbers) {
    const picked = data.allowedNumberIds ?? (data.allowedNumberId === undefined ? [] : [data.allowedNumberId]);
    return { numbers: data.numbers, allowedNumberIds: picked };
  }
  if (data.dates) return { dates: data.dates.map((entry) => entry.date) };
  if (data.booleans) return { booleans: data.booleans.map((choice) => choice === BooleanChoiceValues.YES) };
  if ('boolean' in data) {
    return { booleans: data.boolean === undefined ? [] : [data.boolean === BooleanChoiceValues.YES] };
  }
  if (data.valueIds) return { valueIds: data.valueIds };
  return { valueIds: data.valueId === undefined ? [] : [data.valueId] };
}

export interface VariantOptionData {
  id: string;
  code: string;
  name: string;
  values: { id: string; code: string; value: string }[];
}

// Returns the properties an offering's variants are made from, each with the values the offering comes in
export function variantOptionsOf(properties: OfferingPropertyData[]): VariantOptionData[] {
  return properties
    .filter((property) => property.isVariant)
    .map((property) => ({
      id: property.propertyId,
      code: property.code,
      name: property.name,
      values: property.values.flatMap((value) =>
        value.code === null ? [] : [{ id: value.id, code: value.code, value: value.value }],
      ),
    }));
}

// Returns the properties that describe an offering without making its variants
export function detailPropertiesOf(properties: OfferingPropertyData[]): OfferingPropertyData[] {
  return properties.filter((property) => !property.isVariant);
}

// The variant code = offering code + one segment per variant option, in option order
export function deriveCode(offeringCode: string, options: VariantOptionData[], valueIds: string[]): string {
  const codes = options.flatMap((option) => {
    const match = option.values.find((value) => valueIds.includes(value.id));
    return match ? [match.code] : [];
  });
  return [offeringCode, ...codes].join('-');
}

// One field per variant option, each optional — a variant carries whichever options apply to it, so leaving one blank
// simply omits it from the combination and from the derived code
export function buildAddVariantSchema(options: VariantOptionData[]) {
  const axes = Object.fromEntries(options.map((option) => [option.id, z.string()]));
  return z.object({
    ...axes,
    salesUomId: z.uuid('Unit is required'),
    externalSku: z.string().max(100, 'External SKU cannot exceed 100 characters'),
  });
}
