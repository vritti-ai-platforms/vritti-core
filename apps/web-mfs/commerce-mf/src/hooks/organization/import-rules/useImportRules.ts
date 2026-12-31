import {
  keepPreviousData,
  type UseMutationOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { ORG_IMPORT_RULES } from '@vritti/commerce-permissions/import-rules';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type {
  CreateImportChargePayload,
  CreateImportTariffPayload,
  CreateImportValueRulePayload,
  ImportChargePayload,
  ImportChargesTableResponse,
  ImportTariffPayload,
  ImportTariffsTableResponse,
  ImportValueRulePayload,
  ImportValueRulesTableResponse,
  UpdateImportRuleVars,
} from '@/schemas/import-rules';
import {
  createImportCharge,
  createImportTariff,
  createImportValueRule,
  deleteImportCharge,
  deleteImportTariff,
  deleteImportValueRule,
  getImportChargesTable,
  getImportTariffsTable,
  getImportValueRulesTable,
  updateImportCharge,
  updateImportTariff,
  updateImportValueRule,
} from '@/services/organization/import-rules.service';
import { IMPORT_CHARGES_TABLE_KEY, IMPORT_TARIFFS_TABLE_KEY, IMPORT_VALUE_RULES_TABLE_KEY } from './keys';

type Options<TData, TVars> = Omit<UseMutationOptions<TData, AxiosError, TVars>, 'mutationFn'>;

// Runs an import rule command and refreshes whatever reads import rules
function useImportRuleCommand<TData, TVars>(
  mutationFn: (vars: TVars) => Promise<TData>,
  options?: Options<TData, TVars>,
) {
  const queryClient = useQueryClient();
  return useMutation<TData, AxiosError, TVars>({
    ...options,
    mutationFn,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.importRules]);
      options?.onSuccess?.(...args);
    },
  });
}

// Fetches the import charges; self-gates on their view permission
export function useImportChargesTable() {
  const { available } = usePermission(ORG_IMPORT_RULES.view);
  return useQuery<ImportChargesTableResponse, AxiosError>({
    queryKey: IMPORT_CHARGES_TABLE_KEY,
    queryFn: getImportChargesTable,
    placeholderData: keepPreviousData,
    enabled: available,
  });
}

// Fetches the tariffs; self-gates on their view permission
export function useImportTariffsTable() {
  const { available } = usePermission(ORG_IMPORT_RULES.tariffs.view);
  return useQuery<ImportTariffsTableResponse, AxiosError>({
    queryKey: IMPORT_TARIFFS_TABLE_KEY,
    queryFn: getImportTariffsTable,
    placeholderData: keepPreviousData,
    enabled: available,
  });
}

// Fetches the countries' customs value rules; self-gates on their view permission
export function useImportValueRulesTable() {
  const { available } = usePermission(ORG_IMPORT_RULES.customsValue.view);
  return useQuery<ImportValueRulesTableResponse, AxiosError>({
    queryKey: IMPORT_VALUE_RULES_TABLE_KEY,
    queryFn: getImportValueRulesTable,
    placeholderData: keepPreviousData,
    enabled: available,
  });
}

// Adds an import charge
export function useCreateImportCharge(
  options?: Options<CreateResponse<{ id: string; code: string }>, CreateImportChargePayload>,
) {
  return useImportRuleCommand(createImportCharge, options);
}

// Changes an import charge
export function useUpdateImportCharge(options?: Options<SuccessResponse, UpdateImportRuleVars<ImportChargePayload>>) {
  return useImportRuleCommand(updateImportCharge, options);
}

// Deletes an import charge
export function useDeleteImportCharge(options?: Options<SuccessResponse, string>) {
  return useImportRuleCommand(deleteImportCharge, options);
}

// Adds a tariff
export function useCreateImportTariff(options?: Options<CreateResponse<{ id: string }>, CreateImportTariffPayload>) {
  return useImportRuleCommand(createImportTariff, options);
}

// Changes a tariff
export function useUpdateImportTariff(options?: Options<SuccessResponse, UpdateImportRuleVars<ImportTariffPayload>>) {
  return useImportRuleCommand(updateImportTariff, options);
}

// Deletes a tariff
export function useDeleteImportTariff(options?: Options<SuccessResponse, string>) {
  return useImportRuleCommand(deleteImportTariff, options);
}

// Adds a country's customs value rule
export function useCreateImportValueRule(
  options?: Options<CreateResponse<{ id: string }>, CreateImportValueRulePayload>,
) {
  return useImportRuleCommand(createImportValueRule, options);
}

// Changes a country's customs value rule
export function useUpdateImportValueRule(
  options?: Options<SuccessResponse, UpdateImportRuleVars<ImportValueRulePayload>>,
) {
  return useImportRuleCommand(updateImportValueRule, options);
}

// Deletes a country's customs value rule
export function useDeleteImportValueRule(options?: Options<SuccessResponse, string>) {
  return useImportRuleCommand(deleteImportValueRule, options);
}
