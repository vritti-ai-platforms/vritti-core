import axios from '@vritti/quantum-ui/axios';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type {
  CreatedEWayBillThreshold,
  CreateEWayBillThresholdPayload,
  EWayBillThresholdDefault,
  EWayBillThresholdsTableResponse,
  UpdateEWayBillThresholdPayload,
} from '@/schemas/e-way-bill-thresholds';

const BASE = 'commerce-api/org/e-way-bill-thresholds';

// Sets a state's own e-way bill threshold
export function createEWayBillThreshold(
  data: CreateEWayBillThresholdPayload,
): Promise<CreateResponse<CreatedEWayBillThreshold>> {
  return axios.post<CreateResponse<CreatedEWayBillThreshold>>(BASE, data).then((r) => r.data);
}

// Changes a state's e-way bill threshold
export function updateEWayBillThreshold({ id, threshold }: UpdateEWayBillThresholdPayload): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${id}`, { threshold }).then((r) => r.data);
}

// Fetches one page of the states with their own e-way bill threshold
export function getEWayBillThresholdsTable(): Promise<EWayBillThresholdsTableResponse> {
  return axios.get<EWayBillThresholdsTableResponse>(`${BASE}/table`).then((r) => r.data);
}

// Fetches the threshold that applies in a state without its own
export function getEWayBillThresholdDefault(): Promise<EWayBillThresholdDefault> {
  return axios.get<EWayBillThresholdDefault>(`${BASE}/default`).then((r) => r.data);
}

// Removes a state's own threshold, so the default applies there again
export function deleteEWayBillThreshold(id: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/${id}`).then((r) => r.data);
}
