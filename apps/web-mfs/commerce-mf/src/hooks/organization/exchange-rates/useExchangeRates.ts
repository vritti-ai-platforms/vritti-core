import { type UseMutationOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ORG_EXCHANGE_RATES } from '@vritti/commerce-permissions/exchange-rates';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type {
  CreateExchangeRatePayload,
  CreateExchangeRateTypePayload,
  ExchangeRateSettings,
  ExchangeRatesTableResponse,
  ExchangeRateTypesTableResponse,
  UpdateExchangeRateTypeVars,
  UpdateExchangeRateVars,
} from '@/schemas/exchange-rates';
import {
  createExchangeRate,
  createExchangeRateType,
  deleteExchangeRate,
  deleteExchangeRateType,
  getExchangeRateSettings,
  getExchangeRatesTable,
  getExchangeRateTypesTable,
  updateExchangeRate,
  updateExchangeRateSettings,
  updateExchangeRateType,
} from '@/services/organization/exchange-rates.service';
import { EXCHANGE_RATE_SETTINGS_KEY, EXCHANGE_RATE_TYPES_TABLE_KEY, EXCHANGE_RATES_TABLE_KEY } from './keys';

type Options<TData, TVars> = Omit<UseMutationOptions<TData, AxiosError, TVars>, 'mutationFn'>;

// Runs an exchange rate command and refreshes whatever reads exchange rates
function useExchangeRateCommand<TData, TVars>(
  mutationFn: (vars: TVars) => Promise<TData>,
  options?: Options<TData, TVars>,
) {
  const queryClient = useQueryClient();
  return useMutation<TData, AxiosError, TVars>({
    ...options,
    mutationFn,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.exchangeRates]);
      options?.onSuccess?.(...args);
    },
  });
}

// Fetches the organization's exchange rates; self-gates on the view permission
export function useExchangeRatesTable() {
  const { available } = usePermission(ORG_EXCHANGE_RATES.view);
  return useQuery<ExchangeRatesTableResponse, AxiosError>({
    queryKey: EXCHANGE_RATES_TABLE_KEY,
    queryFn: getExchangeRatesTable,
    enabled: available,
  });
}

// Fetches the organization's rate types; self-gates on the rate types view permission
export function useExchangeRateTypesTable() {
  const { available } = usePermission(ORG_EXCHANGE_RATES.types.view);
  return useQuery<ExchangeRateTypesTableResponse, AxiosError>({
    queryKey: EXCHANGE_RATE_TYPES_TABLE_KEY,
    queryFn: getExchangeRateTypesTable,
    enabled: available,
  });
}

// Fetches the rate type each kind of document converts at; self-gates on its view permission
export function useExchangeRateSettings() {
  const { available } = usePermission(ORG_EXCHANGE_RATES.documents.view);
  return useQuery<ExchangeRateSettings | null, AxiosError>({
    queryKey: EXCHANGE_RATE_SETTINGS_KEY,
    queryFn: getExchangeRateSettings,
    enabled: available,
  });
}

// Adds an exchange rate of a type from a day on
export function useCreateExchangeRate(options?: Options<CreateResponse<{ id: string }>, CreateExchangeRatePayload>) {
  return useExchangeRateCommand(createExchangeRate, options);
}

// Creates a rate type
export function useCreateExchangeRateType(
  options?: Options<CreateResponse<{ id: string; code: string }>, CreateExchangeRateTypePayload>,
) {
  return useExchangeRateCommand(createExchangeRateType, options);
}

// Corrects what an exchange rate says
export function useUpdateExchangeRate(options?: Options<SuccessResponse, UpdateExchangeRateVars>) {
  return useExchangeRateCommand(updateExchangeRate, options);
}

// Renames a rate type and changes how its rates are read
export function useUpdateExchangeRateType(options?: Options<SuccessResponse, UpdateExchangeRateTypeVars>) {
  return useExchangeRateCommand(updateExchangeRateType, options);
}

// Sets the rate type each kind of document converts at
export function useUpdateExchangeRateSettings(options?: Options<SuccessResponse, ExchangeRateSettings>) {
  return useExchangeRateCommand(updateExchangeRateSettings, options);
}

// Deletes an exchange rate
export function useDeleteExchangeRate(options?: Options<SuccessResponse, string>) {
  return useExchangeRateCommand(deleteExchangeRate, options);
}

// Deletes a rate type
export function useDeleteExchangeRateType(options?: Options<SuccessResponse, string>) {
  return useExchangeRateCommand(deleteExchangeRateType, options);
}
