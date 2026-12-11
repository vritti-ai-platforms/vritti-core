import {
  keepPreviousData,
  type UseMutationOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { SITE_INVENTORY_ITEMS } from '@vritti/commerce-permissions/inventory-items';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type {
  AddSourcingRulesPayload,
  ItemSourcingRulesTableResponse,
  SourcingRulesAddPreview,
  UpdateSourcingRulesPayload,
} from '@/schemas/sourcing-rules';
import {
  addSourcingRules,
  deleteSourcingRules,
  getSourcingRulesTable,
  previewSourcingRules,
  updateSourcingRules,
} from '@/services/site/inventory-item-sourcing-rules.service';
import { INVENTORY_ITEM_SOURCING_RULES_KEY, INVENTORY_ITEM_SOURCING_RULES_PREVIEW_KEY } from './keys';

type Options<TData, TVars> = Omit<UseMutationOptions<TData, AxiosError, TVars>, 'mutationFn'>;

// Runs a sourcing rule write and refreshes whatever reads the rules
function useSourcingRuleCommand<TVars>(
  mutationFn: (vars: TVars) => Promise<SuccessResponse>,
  options?: Options<SuccessResponse, TVars>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, TVars>({
    ...options,
    mutationFn,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.inventoryItemSourcingRules]);
      options?.onSuccess?.(...args);
    },
  });
}

// Fetches the item's sourcing rules at the site; self-gated on the view permission
export function useSourcingRulesTable(inventoryItemId: string) {
  const { available } = usePermission(SITE_INVENTORY_ITEMS.sourcingRules.view);
  return useQuery<ItemSourcingRulesTableResponse, AxiosError>({
    queryKey: [...INVENTORY_ITEM_SOURCING_RULES_KEY(inventoryItemId), 'table'],
    queryFn: () => getSourcingRulesTable(inventoryItemId),
    placeholderData: keepPreviousData,
    enabled: available && !!inventoryItemId,
  });
}

// Fetches what adding the item's sourcing rules would do, once suppliers are picked
export function useSourcingRulesAddPreview(inventoryItemId: string, data: AddSourcingRulesPayload) {
  const { available } = usePermission(SITE_INVENTORY_ITEMS.sourcingRules.add);
  return useQuery<SourcingRulesAddPreview, AxiosError>({
    queryKey: INVENTORY_ITEM_SOURCING_RULES_PREVIEW_KEY(inventoryItemId, data),
    queryFn: () => previewSourcingRules(inventoryItemId, data),
    placeholderData: keepPreviousData,
    enabled: available && data.supplierIds.length > 0,
  });
}

// Adds the item's sourcing rules at the site
export function useAddSourcingRules(
  inventoryItemId: string,
  options?: Options<SuccessResponse, AddSourcingRulesPayload>,
) {
  return useSourcingRuleCommand((data: AddSourcingRulesPayload) => addSourcingRules(inventoryItemId, data), options);
}

// Changes the rule or validity of the item's sourcing rules at the site
export function useUpdateSourcingRules(
  inventoryItemId: string,
  options?: Options<SuccessResponse, UpdateSourcingRulesPayload>,
) {
  return useSourcingRuleCommand(
    (data: UpdateSourcingRulesPayload) => updateSourcingRules(inventoryItemId, data),
    options,
  );
}

// Removes the item's sourcing rules at the site
export function useDeleteSourcingRules(inventoryItemId: string, options?: Options<SuccessResponse, string[]>) {
  return useSourcingRuleCommand((ids: string[]) => deleteSourcingRules(inventoryItemId, ids), options);
}
