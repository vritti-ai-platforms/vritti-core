import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z, zodCodeField } from '@vritti/quantum-ui/zod';

export interface PurchasingGroupData {
  id: string;
  code: string;
  name: string;
  email: string | null;
  phone: string | null;
  isActive: boolean;
  siteItemCount: number;
  purchaseCount: number;
  purchaseItemCount: number;
  purchaseOrderCount: number;
  canDelete: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreatedPurchasingGroup {
  id: string;
  code: string;
}

export type PurchasingGroupsTableResponse = TableResponse<PurchasingGroupData>;

export const purchasingGroupFormSchema = z.object({
  code: zodCodeField({ max: 100 }),
  name: z.string({ error: 'Name is required' }).trim().min(1, 'Name is required').max(255),
  email: z.email('Enter a valid email').max(255).or(z.literal('')),
  phone: z.string().trim().max(50),
});

export type PurchasingGroupFormData = z.infer<typeof purchasingGroupFormSchema>;

export interface PurchasingGroupPayload {
  code: string;
  name: string;
  email: string | null;
  phone: string | null;
}

export const DEFAULT_PURCHASING_GROUP_FORM: PurchasingGroupFormData = {
  code: '',
  name: '',
  email: '',
  phone: '',
};

// Sends an empty e-mail or phone as null, which clears it
export function toPurchasingGroupPayload(form: PurchasingGroupFormData): PurchasingGroupPayload {
  return {
    code: form.code,
    name: form.name,
    email: form.email || null,
    phone: form.phone || null,
  };
}

// Starts the edit form from a purchasing group, its missing contacts as empty inputs
export function toPurchasingGroupForm(group: PurchasingGroupData): PurchasingGroupFormData {
  return {
    code: group.code,
    name: group.name,
    email: group.email ?? '',
    phone: group.phone ?? '',
  };
}

export type PurchasingGroupSelectSource = 'id' | 'name' | 'code';

export type PurchasingGroupSelectSort = 'name' | 'code';

export const setPurchasingGroupSchema = z.object({
  purchasingGroupId: z.uuid('Purchasing group is required').nullable(),
});

export type SetPurchasingGroupFormData = z.infer<typeof setPurchasingGroupSchema>;

export interface SetPurchasingGroupPayload {
  purchasingGroupId: string | null;
}

export interface BulkSetPurchasingGroupPayload {
  purchasingGroupId: string | null;
  allMatching: boolean;
  inventoryItemIds: string[];
  excludedIds: string[];
}

export interface SiteItemsSelectionData {
  allMatching: boolean;
  ids: string[];
  excludedIds: string[];
  count: number;
}
