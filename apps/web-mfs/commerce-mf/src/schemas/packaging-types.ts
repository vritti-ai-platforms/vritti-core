import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z, zodCodeField, zodNumericField } from '@vritti/quantum-ui/zod';

export interface PackagingTypeItemData {
  id: string;
  inventoryItemId: string;
  inventoryItemName: string;
  inventoryItemSku: string;
  uomSymbol: string;
  uomDecimals: number;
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

const SIZE_DECIMALS = 3;

// A required figure above zero with no more decimals than allowed
function positiveFigure(label: string, decimals: number | undefined) {
  return zodNumericField({
    required: `${label} is required`,
    positive: true,
    positiveMessage: `${label} must be more than 0`,
    decimals,
  });
}

export const packagingTypeFormSchema = z.object({
  code: zodCodeField({ max: 50 }),
  name: z.string({ error: 'Name is required' }).min(1, 'Name is required').max(100),
  length: positiveFigure('Length', SIZE_DECIMALS),
  width: positiveFigure('Width', SIZE_DECIMALS),
  height: positiveFigure('Height', SIZE_DECIMALS),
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

// The quantity keeps to the decimals of the item's stock unit, unknown until an item is picked
export function buildAddPackagingTypeItemSchema({ decimals }: { decimals: number | undefined }) {
  return z.object({
    inventoryItemId: z.uuid('Choose a packaging item'),
    quantity: positiveFigure('Quantity', decimals),
  });
}

export type AddPackagingTypeItemFormData = z.infer<ReturnType<typeof buildAddPackagingTypeItemSchema>>;

export function buildUpdatePackagingTypeItemSchema({ decimals }: { decimals: number }) {
  return z.object({ quantity: positiveFigure('Quantity', decimals) });
}

export type UpdatePackagingTypeItemFormData = z.infer<ReturnType<typeof buildUpdatePackagingTypeItemSchema>>;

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
