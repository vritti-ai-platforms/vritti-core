import axios from '@vritti/quantum-ui/axios';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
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

const BASE = 'commerce-api/org/import-rules';

// Fetches the import charges for the data table
export function getImportChargesTable(): Promise<ImportChargesTableResponse> {
  return axios.get<ImportChargesTableResponse>(`${BASE}/charges/table`).then((r) => r.data);
}

// Fetches the tariffs for the data table
export function getImportTariffsTable(): Promise<ImportTariffsTableResponse> {
  return axios.get<ImportTariffsTableResponse>(`${BASE}/tariffs/table`).then((r) => r.data);
}

// Fetches the countries' customs value rules for the data table
export function getImportValueRulesTable(): Promise<ImportValueRulesTableResponse> {
  return axios.get<ImportValueRulesTableResponse>(`${BASE}/value-rules/table`).then((r) => r.data);
}

// Adds a duty, import tax or fee a country charges
export function createImportCharge(
  data: CreateImportChargePayload,
): Promise<CreateResponse<{ id: string; code: string }>> {
  return axios.post<CreateResponse<{ id: string; code: string }>>(`${BASE}/charges`, data).then((r) => r.data);
}

// Adds what a charge comes to for some goods from a day on
export function createImportTariff(data: CreateImportTariffPayload): Promise<CreateResponse<{ id: string }>> {
  return axios.post<CreateResponse<{ id: string }>>(`${BASE}/tariffs`, data).then((r) => r.data);
}

// Sets what a country counts in the customs value
export function createImportValueRule(data: CreateImportValueRulePayload): Promise<CreateResponse<{ id: string }>> {
  return axios.post<CreateResponse<{ id: string }>>(`${BASE}/value-rules`, data).then((r) => r.data);
}

// Changes how a charge is worked out
export function updateImportCharge({ id, data }: UpdateImportRuleVars<ImportChargePayload>): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/charges/${id}`, data).then((r) => r.data);
}

// Changes a tariff's goods, rate or dates
export function updateImportTariff({ id, data }: UpdateImportRuleVars<ImportTariffPayload>): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/tariffs/${id}`, data).then((r) => r.data);
}

// Changes what a country counts in the customs value
export function updateImportValueRule({
  id,
  data,
}: UpdateImportRuleVars<ImportValueRulePayload>): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/value-rules/${id}`, data).then((r) => r.data);
}

// Deletes a charge with its tariffs
export function deleteImportCharge(id: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/charges/${id}`).then((r) => r.data);
}

// Deletes a tariff
export function deleteImportTariff(id: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/tariffs/${id}`).then((r) => r.data);
}

// Deletes a country's customs value rule
export function deleteImportValueRule(id: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/value-rules/${id}`).then((r) => r.data);
}
