import axios from '@vritti/quantum-ui/axios';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type {
  CreatedPurchasingGroup,
  PurchasingGroupPayload,
  PurchasingGroupsTableResponse,
} from '@/schemas/purchasing-groups';

const BASE = 'commerce-api/org/purchasing-groups';

// Fetches the current page of purchasing groups from the saved table state
export function getPurchasingGroupsTable(): Promise<PurchasingGroupsTableResponse> {
  return axios.get<PurchasingGroupsTableResponse>(`${BASE}/table`).then((r) => r.data);
}

// Creates a purchasing group
export function createPurchasingGroup(data: PurchasingGroupPayload): Promise<CreateResponse<CreatedPurchasingGroup>> {
  return axios.post<CreateResponse<CreatedPurchasingGroup>>(BASE, data).then((r) => r.data);
}

// Updates a purchasing group's code, name and buyer contacts
export function updatePurchasingGroup({
  id,
  data,
}: {
  id: string;
  data: PurchasingGroupPayload;
}): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${id}`, data).then((r) => r.data);
}

// Activates or deactivates a purchasing group
export function setPurchasingGroupActive({
  id,
  isActive,
}: {
  id: string;
  isActive: boolean;
}): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${id}/active`, { isActive }).then((r) => r.data);
}

// Deletes a purchasing group nothing uses yet
export function deletePurchasingGroup(id: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/${id}`).then((r) => r.data);
}
