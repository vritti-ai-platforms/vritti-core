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
  MoveSourcingRulePayload,
  SourcingRuleMoveDefaults,
  SourcingRulesChangePreview,
  SourcingRuleTimelineTableResponse,
  UpdateSourcingRulePayload,
} from '@/schemas/sourcing-rules';
import {
  addSourcingRules,
  deleteSourcingRule,
  getSourcingRuleMoveDefaults,
  getSourcingRulesTable,
  moveSourcingRule,
  previewSourcingRuleMove,
  previewSourcingRules,
  previewSourcingRuleUpdate,
  updateSourcingRule,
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

// Fetches one page of the item's sourcing timeline at the site; self-gated on the view permission
export function useSourcingRulesTable(inventoryItemId: string) {
  const { available } = usePermission(SITE_INVENTORY_ITEMS.sourcingRules.view);
  return useQuery<SourcingRuleTimelineTableResponse, AxiosError>({
    queryKey: [...INVENTORY_ITEM_SOURCING_RULES_KEY(inventoryItemId), 'table'],
    queryFn: () => getSourcingRulesTable(inventoryItemId),
    enabled: available && !!inventoryItemId,
  });
}

// Fetches what adding rules would do, once suppliers are picked
export function useSourcingRulesAddPreview(inventoryItemId: string, data: AddSourcingRulesPayload) {
  const { available } = usePermission(SITE_INVENTORY_ITEMS.sourcingRules.add);
  return useQuery<SourcingRulesChangePreview, AxiosError>({
    queryKey: INVENTORY_ITEM_SOURCING_RULES_PREVIEW_KEY(inventoryItemId, 'add', data),
    queryFn: () => previewSourcingRules(inventoryItemId, data),
    placeholderData: keepPreviousData,
    enabled: available && data.supplierIds.length > 0,
  });
}

// Fetches what changing one rule would do
export function useSourcingRuleUpdatePreview(inventoryItemId: string, ruleId: string, data: UpdateSourcingRulePayload) {
  const { available } = usePermission(SITE_INVENTORY_ITEMS.sourcingRules.edit);
  return useQuery<SourcingRulesChangePreview, AxiosError>({
    queryKey: INVENTORY_ITEM_SOURCING_RULES_PREVIEW_KEY(inventoryItemId, `update-${ruleId}`, data),
    queryFn: () => previewSourcingRuleUpdate(inventoryItemId, ruleId, data),
    placeholderData: keepPreviousData,
    enabled: available && !!ruleId,
  });
}

// Fetches what moving a supplier would do, once the move has a start
export function useSourcingRuleMovePreview(inventoryItemId: string, data: MoveSourcingRulePayload) {
  const { available } = usePermission(SITE_INVENTORY_ITEMS.sourcingRules.edit);
  return useQuery<SourcingRulesChangePreview, AxiosError>({
    queryKey: INVENTORY_ITEM_SOURCING_RULES_PREVIEW_KEY(inventoryItemId, 'move', data),
    queryFn: () => previewSourcingRuleMove(inventoryItemId, data),
    placeholderData: keepPreviousData,
    enabled: available && !!data.from,
  });
}

// Fetches where a move dragged on a day applies by default
export function useSourcingRuleMoveDefaults(inventoryItemId: string, on: string) {
  const { available } = usePermission(SITE_INVENTORY_ITEMS.sourcingRules.edit);
  return useQuery<SourcingRuleMoveDefaults, AxiosError>({
    queryKey: [...INVENTORY_ITEM_SOURCING_RULES_KEY(inventoryItemId), 'move-defaults', on],
    queryFn: () => getSourcingRuleMoveDefaults(inventoryItemId, on),
    enabled: available,
  });
}

// Adds a rule at the site for each supplier
export function useAddSourcingRules(
  inventoryItemId: string,
  options?: Options<SuccessResponse, AddSourcingRulesPayload>,
) {
  return useSourcingRuleCommand((data: AddSourcingRulesPayload) => addSourcingRules(inventoryItemId, data), options);
}

// Changes one rule
export function useUpdateSourcingRule(
  inventoryItemId: string,
  options?: Options<SuccessResponse, { ruleId: string; data: UpdateSourcingRulePayload }>,
) {
  return useSourcingRuleCommand(
    ({ ruleId, data }: { ruleId: string; data: UpdateSourcingRulePayload }) =>
      updateSourcingRule(inventoryItemId, ruleId, data),
    options,
  );
}

// Moves a supplier in the item's order
export function useMoveSourcingRule(
  inventoryItemId: string,
  options?: Options<SuccessResponse, MoveSourcingRulePayload>,
) {
  return useSourcingRuleCommand((data: MoveSourcingRulePayload) => moveSourcingRule(inventoryItemId, data), options);
}

// Removes one rule
export function useDeleteSourcingRule(inventoryItemId: string, options?: Options<SuccessResponse, string>) {
  return useSourcingRuleCommand((ruleId: string) => deleteSourcingRule(inventoryItemId, ruleId), options);
}
