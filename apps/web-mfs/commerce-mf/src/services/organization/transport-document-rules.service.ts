import axios from '@vritti/quantum-ui/axios';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type {
  CreatedTransportDocumentRule,
  CreateTransportDocumentRulePayload,
  TransportDocumentRulesTableResponse,
  UpdateTransportDocumentRulePayload,
} from '@/schemas/transport-document-rules';

const BASE = 'commerce-api/org/transport-document-rules';

// Sets the document goods sent from a country or one of its regions travel with
export function createTransportDocumentRule(
  data: CreateTransportDocumentRulePayload,
): Promise<CreateResponse<CreatedTransportDocumentRule>> {
  return axios.post<CreateResponse<CreatedTransportDocumentRule>>(BASE, data).then((r) => r.data);
}

// Changes a rule's document name and threshold
export function updateTransportDocumentRule({
  id,
  ...data
}: UpdateTransportDocumentRulePayload): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${id}`, data).then((r) => r.data);
}

// Fetches one page of the transport document rules
export function getTransportDocumentRulesTable(): Promise<TransportDocumentRulesTableResponse> {
  return axios.get<TransportDocumentRulesTableResponse>(`${BASE}/table`).then((r) => r.data);
}

// Removes a rule
export function deleteTransportDocumentRule(id: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/${id}`).then((r) => r.data);
}
