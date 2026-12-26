import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z, zodCodeField, zodNumericField } from '@vritti/quantum-ui/zod';

export const PropertyTypeValues = {
  TEXT: 'TEXT',
  NUMBER: 'NUMBER',
  BOOLEAN: 'BOOLEAN',
  DATE: 'DATE',
  VALUE_LIST: 'VALUE_LIST',
} as const;
export type PropertyType = (typeof PropertyTypeValues)[keyof typeof PropertyTypeValues];

export const PROPERTY_TYPE_LABELS: Record<PropertyType, string> = {
  [PropertyTypeValues.TEXT]: 'Text',
  [PropertyTypeValues.NUMBER]: 'Number',
  [PropertyTypeValues.BOOLEAN]: 'Boolean',
  [PropertyTypeValues.DATE]: 'Date',
  [PropertyTypeValues.VALUE_LIST]: 'Value list',
};

const PROPERTY_TYPE_DESCRIPTIONS: Record<PropertyType, string> = {
  [PropertyTypeValues.VALUE_LIST]: 'One of a list you manage, such as a brand or a colour',
  [PropertyTypeValues.NUMBER]: 'A figure, with a unit if you choose one, such as a weight',
  [PropertyTypeValues.BOOLEAN]: 'Yes or no, such as vegetarian',
  [PropertyTypeValues.DATE]: 'A date, such as a release date',
  [PropertyTypeValues.TEXT]: 'Free text, such as ingredients',
};

export const PROPERTY_TYPE_OPTIONS = [
  PropertyTypeValues.VALUE_LIST,
  PropertyTypeValues.NUMBER,
  PropertyTypeValues.BOOLEAN,
  PropertyTypeValues.DATE,
  PropertyTypeValues.TEXT,
].map((value) => ({ value, label: PROPERTY_TYPE_LABELS[value], description: PROPERTY_TYPE_DESCRIPTIONS[value] }));

export const MAX_PROPERTY_DECIMAL_PLACES = 6;

export interface PropertyValueData {
  id: string;
  propertyId: string;
  code: string;
  value: string;
  sortOrder: number;
  canDelete: boolean;
}

export interface PropertyAllowedNumberData {
  id: string;
  number: string;
  uomId: string | null;
  uomSymbol: string | null;
}

export interface PropertyTableRow {
  id: string;
  code: string;
  name: string;
  description: string | null;
  type: PropertyType;
  uomDimensionId: string | null;
  unitGroupName: string | null;
  decimalPlaces: number | null;
  isMultiValued: boolean;
  allowsOtherValues: boolean;
  trueLabel: string | null;
  falseLabel: string | null;
  isActive: boolean;
  valueCount: number;
  allowedNumberCount: number;
  categoryCount: number;
  offeringCount: number;
  canDelete: boolean;
  createdAt: string;
  updatedAt: string;
}

export type PropertyData = PropertyTableRow & {
  values: PropertyValueData[];
  allowedNumbers: PropertyAllowedNumberData[];
};

export type PropertiesTableResponse = TableResponse<PropertyTableRow>;

export interface CreatedProperty {
  id: string;
  code: string;
}

export type PropertySelectSource = 'id' | 'name' | 'code';
export type PropertySelectSort = 'name' | 'code';
export interface PropertySelectFields {
  code: string;
  type: PropertyType;
  uomDimensionId: string | null;
  decimalPlaces: number | null;
  isMultiValued: boolean;
}

export type PropertyAllowedNumberSelectSource = 'id' | 'label';
export type PropertyAllowedNumberSelectSort = 'size';

export type PropertyValueSelectSource = 'id' | 'value' | 'code';
export type PropertyValueSelectSort = 'sortOrder' | 'value';
export interface PropertyValueSelectFields {
  code: string;
}

export const UomDimensionPickerModeValues = {
  ALL: 'all',
  PHYSICAL: 'physical',
} as const;
export type UomDimensionSelectSource = 'id' | 'name';
export type UomDimensionSelectSort = 'name';

const propertyName = z.string({ error: 'Name is required' }).min(1, 'Name is required').max(100);
const propertyDescription = z.string().max(500, 'Description cannot exceed 500 characters');
const decimalPlaces = zodNumericField({ integer: true, min: 0, max: MAX_PROPERTY_DECIMAL_PLACES });
const booleanLabel = z.string({ error: 'Label is required' }).min(1, 'Label is required').max(100);

export const createPropertySchema = z
  .object({
    type: z.enum(PropertyTypeValues, { error: 'Type is required' }),
    code: zodCodeField({ max: 50 }),
    name: propertyName,
    description: propertyDescription,
    isMultiValued: z.boolean().optional(),
    uomDimensionId: z.uuid().optional(),
    decimalPlaces: decimalPlaces.optional(),
    trueLabel: z.string().max(100).optional(),
    falseLabel: z.string().max(100).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.type === PropertyTypeValues.NUMBER && data.decimalPlaces === undefined) {
      ctx.addIssue({ code: 'custom', path: ['decimalPlaces'], message: 'Decimal places are required' });
    }
    if (data.type !== PropertyTypeValues.BOOLEAN) return;
    if (!data.trueLabel) ctx.addIssue({ code: 'custom', path: ['trueLabel'], message: 'Label is required' });
    if (!data.falseLabel) ctx.addIssue({ code: 'custom', path: ['falseLabel'], message: 'Label is required' });
    if (data.trueLabel && data.falseLabel && data.trueLabel.toLowerCase() === data.falseLabel.toLowerCase()) {
      ctx.addIssue({ code: 'custom', path: ['falseLabel'], message: 'Must differ from the label for yes' });
    }
  });

export type CreatePropertyFormInput = z.input<typeof createPropertySchema>;
export type CreatePropertyFormData = z.output<typeof createPropertySchema>;

export interface CreatePropertyPayload {
  type: PropertyType;
  code: string;
  name: string;
  description: string | null;
  isMultiValued?: boolean;
  uomDimensionId?: string;
  decimalPlaces?: number;
  trueLabel?: string;
  falseLabel?: string;
}

// Sends only the fields the chosen type has, and an empty description as none
export function toCreatePropertyPayload(data: CreatePropertyFormData): CreatePropertyPayload {
  const base = {
    type: data.type,
    code: data.code,
    name: data.name,
    description: data.description === '' ? null : data.description,
  };
  if (data.type === PropertyTypeValues.VALUE_LIST) return { ...base, isMultiValued: data.isMultiValued === true };
  if (data.type === PropertyTypeValues.NUMBER) {
    return { ...base, uomDimensionId: data.uomDimensionId, decimalPlaces: data.decimalPlaces };
  }
  if (data.type === PropertyTypeValues.BOOLEAN) {
    return { ...base, trueLabel: data.trueLabel, falseLabel: data.falseLabel };
  }
  return base;
}

// Builds the edit form's schema for a property of the given type: only the fields that type has
export function buildUpdatePropertySchema(type: PropertyType) {
  const base = z.object({ name: propertyName, description: propertyDescription });
  if (type === PropertyTypeValues.NUMBER) return base.extend({ decimalPlaces });
  if (type === PropertyTypeValues.VALUE_LIST) return base.extend({ isMultiValued: z.boolean() });
  if (type === PropertyTypeValues.BOOLEAN) return base.extend({ trueLabel: booleanLabel, falseLabel: booleanLabel });
  return base;
}

export interface UpdatePropertyFormData {
  name: string;
  description: string;
  decimalPlaces?: number;
  isMultiValued?: boolean;
  trueLabel?: string;
  falseLabel?: string;
}

export type UpdatePropertyPayload = Omit<UpdatePropertyFormData, 'description'> & { description: string | null };

// Sends an empty description as none
export function toUpdatePropertyPayload(data: UpdatePropertyFormData): UpdatePropertyPayload {
  return { ...data, description: data.description === '' ? null : data.description };
}

export interface UpdatePropertyData {
  id: string;
  data: UpdatePropertyPayload;
}

export const propertyListValueSchema = z.object({
  id: z.uuid().optional(),
  code: zodCodeField({ max: 50 }),
  value: z.string({ error: 'Name is required' }).min(1, 'Name is required').max(100),
});

export const propertyValuesSchema = z.object({
  values: z.array(propertyListValueSchema),
});

export type PropertyValuesFormData = z.infer<typeof propertyValuesSchema>;

export interface UpsertPropertyValuesData {
  propertyId: string;
  values: PropertyValuesFormData['values'];
}

const allowedNumberSchema = z.object({
  number: z
    .string({ error: 'Enter a number' })
    .trim()
    .regex(/^-?\d+(\.\d+)?$/, 'Enter a number'),
  uomId: z.uuid('Unit is required').optional(),
});

// Builds the form schema for the numbers a number property offers; each takes a unit when the property measures in a
// unit group, and taking only these numbers needs at least one
export function buildAllowedNumbersSchema(uomDimensionId: string | null) {
  const entry = uomDimensionId === null ? allowedNumberSchema.omit({ uomId: true }) : allowedNumberSchema.required();
  return z
    .object({ onlyThese: z.boolean(), numbers: z.array(entry) })
    .refine((data) => !data.onlyThese || data.numbers.length > 0, {
      path: ['onlyThese'],
      message: 'Add at least one number first',
    });
}

export interface AllowedNumbersFormData {
  onlyThese: boolean;
  numbers: { number: string; uomId?: string }[];
}

export interface SetPropertyAllowedNumbersData {
  propertyId: string;
  allowsOtherValues: boolean;
  numbers: { number: string; uomId?: string }[];
}

export interface SetPropertyActiveData {
  id: string;
  isActive: boolean;
}
