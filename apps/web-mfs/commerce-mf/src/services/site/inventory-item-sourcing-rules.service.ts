import axios from '@vritti/quantum-ui/axios';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type {
  AddSourcingRulesPayload,
  MoveSourcingRulePayload,
  SourcingRuleMoveDefaults,
  SourcingRulesChangePreview,
  SourcingRuleTimelineTableResponse,
  UpdateSourcingRulePayload,
} from '@/schemas/sourcing-rules';

const BASE = 'commerce-api/site/inventory-items';

// Adds a rule at the site for each supplier over the period
export function addSourcingRules(itemId: string, data: AddSourcingRulesPayload): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`${BASE}/${itemId}/sourcing-rules`, data).then((r) => r.data);
}

// Changes one of the item's sourcing rules at the site
export function updateSourcingRule(
  itemId: string,
  ruleId: string,
  data: UpdateSourcingRulePayload,
): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${itemId}/sourcing-rules/${ruleId}`, data).then((r) => r.data);
}

// Moves a supplier in the item's order at the site over a period
export function moveSourcingRule(itemId: string, data: MoveSourcingRulePayload): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`${BASE}/${itemId}/sourcing-rules/move`, data).then((r) => r.data);
}

// Fetches one page of the item's sourcing timeline at the site
export function getSourcingRulesTable(itemId: string): Promise<SourcingRuleTimelineTableResponse> {
  return axios.get<SourcingRuleTimelineTableResponse>(`${BASE}/${itemId}/sourcing-rules/table`).then((r) => r.data);
}

// What adding rules would do, without adding them
export function previewSourcingRules(
  itemId: string,
  data: AddSourcingRulesPayload,
): Promise<SourcingRulesChangePreview> {
  return axios.post<SourcingRulesChangePreview>(`${BASE}/${itemId}/sourcing-rules/preview`, data).then((r) => r.data);
}

// What changing one rule would do, without changing it
export function previewSourcingRuleUpdate(
  itemId: string,
  ruleId: string,
  data: UpdateSourcingRulePayload,
): Promise<SourcingRulesChangePreview> {
  return axios
    .post<SourcingRulesChangePreview>(`${BASE}/${itemId}/sourcing-rules/${ruleId}/preview`, data)
    .then((r) => r.data);
}

// What moving a supplier would do, without moving it
export function previewSourcingRuleMove(
  itemId: string,
  data: MoveSourcingRulePayload,
): Promise<SourcingRulesChangePreview> {
  return axios
    .post<SourcingRulesChangePreview>(`${BASE}/${itemId}/sourcing-rules/move/preview`, data)
    .then((r) => r.data);
}

// Where a move dragged on a day applies by default: the stretch the item's order holds for around that day
export function getSourcingRuleMoveDefaults(itemId: string, on: string): Promise<SourcingRuleMoveDefaults> {
  return axios
    .get<SourcingRuleMoveDefaults>(`${BASE}/${itemId}/sourcing-rules/move-defaults`, { params: { on } })
    .then((r) => r.data);
}

// Removes one of the item's sourcing rules at the site
export function deleteSourcingRule(itemId: string, ruleId: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/${itemId}/sourcing-rules/${ruleId}`).then((r) => r.data);
}
