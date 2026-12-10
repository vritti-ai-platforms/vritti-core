import axios from '@vritti/quantum-ui/axios';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type {
  AddQuotationItemVars,
  CreatedQuotation,
  CreateQuotationPayload,
  PostQuotationFormData,
  QuotationCounts,
  QuotationDetail,
  QuotationItemPayload,
  QuotationPostingChangesTableResponse,
  QuotationPostingOptions,
  QuotationsTableResponse,
  UpdateQuotationPayload,
} from '@/schemas/quotations';

const BASE = 'commerce-api/po/quotations';

// Fetches the purchasing organization's quotations from every supplier
export function getQuotationsTable(): Promise<QuotationsTableResponse> {
  return axios.get<QuotationsTableResponse>(`${BASE}/table`).then((r) => r.data);
}

// Fetches a quotation with its lines
export function getQuotation(quotationId: string): Promise<QuotationDetail> {
  return axios.get<QuotationDetail>(`${BASE}/${quotationId}`).then((r) => r.data);
}

// Fetches how many lines a quotation has, one count per tab
export function getQuotationCounts(quotationId: string): Promise<QuotationCounts> {
  return axios.get<QuotationCounts>(`${BASE}/${quotationId}/counts`).then((r) => r.data);
}

// Records a draft quotation of the purchasing organization
export function createQuotation(data: CreateQuotationPayload): Promise<CreateResponse<CreatedQuotation>> {
  return axios.post<CreateResponse<CreatedQuotation>>(BASE, data).then((r) => r.data);
}

// Updates a quotation's header
export function updateQuotation({
  quotationId,
  data,
}: {
  quotationId: string;
  data: UpdateQuotationPayload;
}): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${quotationId}`, data).then((r) => r.data);
}

// Deletes a quotation, removing its posting and prices first
export function deleteQuotation(quotationId: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/${quotationId}`).then((r) => r.data);
}

// Adds a line to a draft quotation
export function addQuotationItem({
  quotationId,
  data,
}: {
  quotationId: string;
  data: AddQuotationItemVars;
}): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`${BASE}/${quotationId}/items`, data).then((r) => r.data);
}

// Updates a line of a draft quotation
export function updateQuotationItem({
  quotationId,
  itemId,
  data,
}: {
  quotationId: string;
  itemId: string;
  data: QuotationItemPayload;
}): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${quotationId}/items/${itemId}`, data).then((r) => r.data);
}

// Removes a line from a draft quotation
export function removeQuotationItem({
  quotationId,
  itemId,
}: {
  quotationId: string;
  itemId: string;
}): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/${quotationId}/items/${itemId}`).then((r) => r.data);
}

// Posts the quotation as the purchasing organization's prices for the chosen sites, or for every site
export function postQuotation({
  quotationId,
  data,
}: {
  quotationId: string;
  data: PostQuotationFormData;
}): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`${BASE}/${quotationId}/postings`, data).then((r) => r.data);
}

// Fetches whether a quotation can be posted for every site and for each site, and what stops it
export function getQuotationPostingOptions(quotationId: string): Promise<QuotationPostingOptions> {
  return axios.get<QuotationPostingOptions>(`${BASE}/${quotationId}/posting-options`).then((r) => r.data);
}

// Fetches what a quotation's posting wrote, created or changed for the data table
export function getQuotationPostingChangesTable(quotationId: string): Promise<QuotationPostingChangesTableResponse> {
  return axios
    .get<QuotationPostingChangesTableResponse>(`${BASE}/${quotationId}/posting-changes/table`)
    .then((r) => r.data);
}

// Removes the quotation's posting, restoring the prices it replaced
export function removeQuotationPosting(quotationId: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/${quotationId}/postings`).then((r) => r.data);
}
