import axios from '@vritti/quantum-ui/axios';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type {
  CreateExchangeRatePayload,
  CreateExchangeRateTypePayload,
  ExchangeRateSettings,
  ExchangeRatesTableResponse,
  ExchangeRateTypesTableResponse,
  UpdateExchangeRateTypeVars,
  UpdateExchangeRateVars,
} from '@/schemas/exchange-rates';
import type { ExchangeRatio } from '@/utils/exchangeRatio';

const BASE = 'commerce-api/org/exchange-rates';

// Fetches the organization's exchange rates for the data table
export function getExchangeRatesTable(): Promise<ExchangeRatesTableResponse> {
  return axios.get<ExchangeRatesTableResponse>(`${BASE}/table`).then((r) => r.data);
}

// Fetches the organization's rate types for the data table
export function getExchangeRateTypesTable(): Promise<ExchangeRateTypesTableResponse> {
  return axios.get<ExchangeRateTypesTableResponse>(`${BASE}/types/table`).then((r) => r.data);
}

// Fetches the rate type each kind of document converts at; null until the organization has a rate type
export function getExchangeRateSettings(): Promise<ExchangeRateSettings | null> {
  return axios.get<ExchangeRateSettings | null>(`${BASE}/settings`).then((r) => (r.data ? r.data : null));
}

// Adds an exchange rate of a type from a day on
export function createExchangeRate(data: CreateExchangeRatePayload): Promise<CreateResponse<{ id: string }>> {
  return axios.post<CreateResponse<{ id: string }>>(BASE, data).then((r) => r.data);
}

// Creates a rate type
export function createExchangeRateType(
  data: CreateExchangeRateTypePayload,
): Promise<CreateResponse<{ id: string; code: string }>> {
  return axios.post<CreateResponse<{ id: string; code: string }>>(`${BASE}/types`, data).then((r) => r.data);
}

// Corrects what an exchange rate says
export function updateExchangeRate({ id, data }: UpdateExchangeRateVars): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${id}`, data).then((r) => r.data);
}

// Renames a rate type and changes how its rates are read
export function updateExchangeRateType({ id, data }: UpdateExchangeRateTypeVars): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/types/${id}`, data).then((r) => r.data);
}

// Sets the rate type each kind of document converts at
export function updateExchangeRateSettings(data: ExchangeRateSettings): Promise<SuccessResponse> {
  return axios.put<SuccessResponse>(`${BASE}/settings`, data).then((r) => r.data);
}

// Deletes an exchange rate
export function deleteExchangeRate(id: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/${id}`).then((r) => r.data);
}

// Deletes a rate type
export function deleteExchangeRateType(id: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/types/${id}`).then((r) => r.data);
}

export interface ExchangeRatioQuery {
  usage: 'PURCHASING' | 'SALES' | 'INVOICE' | 'CUSTOMS';
  fromCurrencyCode: string;
  toCurrencyCode: string;
  onDate: string;
}

// Looks up what one currency is worth in another on a day for a kind of document; no ratio when no rate is kept
export function getExchangeRatio(params: ExchangeRatioQuery): Promise<{ ratio: ExchangeRatio | null }> {
  return axios
    .get<{ ratio: ExchangeRatio | null }>('commerce-api/select-api/exchange-ratio', { params })
    .then((r) => r.data);
}
