import axios from '@vritti/quantum-ui/axios';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type {
  AddSourcingRulesPayload,
  ItemSourcingRulesTableResponse,
  SourcingRulesAddPreview,
  UpdateSourcingRulesPayload,
} from '@/schemas/sourcing-rules';

const BASE = 'commerce-api/site/inventory-items';

// Adds the item's sourcing rules at the site for the given suppliers
export function addSourcingRules(itemId: string, data: AddSourcingRulesPayload): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`${BASE}/${itemId}/sourcing-rules`, data).then((r) => r.data);
}

// Changes the rule or validity of the item's sourcing rules at the site
export function updateSourcingRules(itemId: string, data: UpdateSourcingRulesPayload): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${itemId}/sourcing-rules`, data).then((r) => r.data);
}

// Fetches the item's sourcing rules at the site
export function getSourcingRulesTable(itemId: string): Promise<ItemSourcingRulesTableResponse> {
  return axios.get<ItemSourcingRulesTableResponse>(`${BASE}/${itemId}/sourcing-rules/table`).then((r) => r.data);
}

// What adding the item's sourcing rules at the site would do, without adding them
export function previewSourcingRules(itemId: string, data: AddSourcingRulesPayload): Promise<SourcingRulesAddPreview> {
  return axios.post<SourcingRulesAddPreview>(`${BASE}/${itemId}/sourcing-rules/preview`, data).then((r) => r.data);
}

// Removes the item's sourcing rules at the site
export function deleteSourcingRules(itemId: string, ids: string[]): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/${itemId}/sourcing-rules`, { data: { ids } }).then((r) => r.data);
}
