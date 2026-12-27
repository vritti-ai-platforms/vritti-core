import axios from '@vritti/quantum-ui/axios';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type {
  CreateValuationRunFormData,
  ValuationRun,
  ValuationRunCreated,
  ValuationRunItemsTableResponse,
  ValuationRunsTableResponse,
  ValuationSettings,
  ValuationSettingsFormData,
} from '@/schemas/stock-valuation';

const BASE = 'commerce-api/le/stock-valuation';

// Values the stock one of the legal entity's sites holds now
export function createValuationRun(data: CreateValuationRunFormData): Promise<ValuationRunCreated> {
  return axios.post<CreateResponse<ValuationRunCreated>>(`${BASE}/runs`, data).then((r) => r.data.data);
}

export function updateValuationSettings(data: ValuationSettingsFormData): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/settings`, data).then((r) => r.data);
}

export function getValuationRun(id: string): Promise<ValuationRun> {
  return axios.get<ValuationRun>(`${BASE}/runs/${id}`, { showSuccessToast: false }).then((r) => r.data);
}

// Fetches the legal entity's valuation runs from the saved table state
export function getValuationRunsTable(): Promise<ValuationRunsTableResponse> {
  return axios.get<ValuationRunsTableResponse>(`${BASE}/runs/table`, { showSuccessToast: false }).then((r) => r.data);
}

// Fetches what a run valued from the saved table state
export function getValuationRunItemsTable(id: string): Promise<ValuationRunItemsTableResponse> {
  return axios
    .get<ValuationRunItemsTableResponse>(`${BASE}/runs/${id}/items/table`, { showSuccessToast: false })
    .then((r) => r.data);
}

export function getValuationSettings(): Promise<ValuationSettings> {
  return axios.get<ValuationSettings>(`${BASE}/settings`, { showSuccessToast: false }).then((r) => r.data);
}
