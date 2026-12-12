import Decimal from '@vritti/quantum-ui/decimal';
import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z, zodCodeField, zodNumericField } from '@vritti/quantum-ui/zod';

export interface PackagingTypeItemData {
  id: string;
  inventoryItemId: string;
  inventoryItemName: string;
  inventoryItemSku: string;
  uomSymbol: string | null;
  quantity: number;
}

export interface PackagingTypeData {
  id: string;
  code: string;
  name: string;
  length: number;
  width: number;
  height: number;
  isActive: boolean;
  itemCount: number;
  items: PackagingTypeItemData[];
  createdAt: string;
  updatedAt: string;
}

export type PackagingTypesTableResponse = TableResponse<PackagingTypeData>;

const MAX_DECIMALS = 3;

// Checks a figure has no more than three decimals; a blank one is left to the required check
function hasAllowedDecimals(value: number): boolean {
  return !Number.isFinite(value) || new Decimal(value).decimalPlaces() <= MAX_DECIMALS;
}

// A required figure above zero with up to three decimals
function positiveFigure(label: string) {
  return zodNumericField({
    required: `${label} is required`,
    positive: true,
    positiveMessage: `${label} must be more than 0`,
  }).refine(hasAllowedDecimals, `Up to ${MAX_DECIMALS} decimal places`);
}

export const packagingTypeFormSchema = z.object({
  code: zodCodeField({ max: 50 }),
  name: z.string({ error: 'Name is required' }).min(1, 'Name is required').max(100),
  length: positiveFigure('Length'),
  width: positiveFigure('Width'),
  height: positiveFigure('Height'),
  isActive: z.boolean(),
});

export type PackagingTypeFormData = z.infer<typeof packagingTypeFormSchema>;

export type CreatePackagingTypePayload = PackagingTypeFormData;
export type UpdatePackagingTypePayload = Partial<PackagingTypeFormData>;

export interface UpdatePackagingTypeVars {
  id: string;
  data: UpdatePackagingTypePayload;
}

// Starts the edit form from a packaging type
export function toPackagingTypeForm(packagingType: PackagingTypeData): PackagingTypeFormData {
  return {
    code: packagingType.code,
    name: packagingType.name,
    length: packagingType.length,
    width: packagingType.width,
    height: packagingType.height,
    isActive: packagingType.isActive,
  };
}

export const addPackagingTypeItemSchema = z.object({
  inventoryItemId: z.uuid('Choose a packaging item'),
  quantity: positiveFigure('Quantity'),
});

export type AddPackagingTypeItemFormData = z.infer<typeof addPackagingTypeItemSchema>;

export const updatePackagingTypeItemSchema = z.object({
  quantity: positiveFigure('Quantity'),
});

export type UpdatePackagingTypeItemFormData = z.infer<typeof updatePackagingTypeItemSchema>;

export interface UpdatePackagingTypeItemVars extends UpdatePackagingTypeItemFormData {
  itemId: string;
}

export type PackagingTypeSelectSource = 'id' | 'name' | 'code';

export type PackagingTypeSelectSort = 'name' | 'code';

export interface PackagingTypeSelectMaterial {
  name: string;
  quantity: number;
  uomSymbol: string | null;
}

export interface PackagingTypeSelectFields {
  length: number;
  width: number;
  height: number;
  materials: PackagingTypeSelectMaterial[];
}

export interface PackagingTypeCardOption {
  value: string;
  label: string;
  additionals: PackagingTypeSelectFields;
}

export interface CreatedPackagingType {
  id: string;
  code: string;
}

export interface CreatedPackagingTypeItem {
  id: string;
}
