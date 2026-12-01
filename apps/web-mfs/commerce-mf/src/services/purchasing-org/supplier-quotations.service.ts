import axios from '@vritti/quantum-ui/axios';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type {
  AddSupplierQuotationItemVars,
  CreatedSupplierQuotation,
  SupplierQuotationCounts,
  SupplierQuotationDetail,
  SupplierQuotationItemPayload,
  SupplierQuotationPayload,
  SupplierQuotationsTableResponse,
} from '@/schemas/supplier-quotations';

function base(supplierId: string): string {
  return `commerce-api/po/suppliers/${supplierId}/quotations`;
}

// Fetches a supplier's quotations of the session purchasing organization
export function getSupplierQuotationsTable(supplierId: string): Promise<SupplierQuotationsTableResponse> {
  return axios.get<SupplierQuotationsTableResponse>(`${base(supplierId)}/table`).then((r) => r.data);
}

// Fetches a quotation with its lines and postings
export function getSupplierQuotation(supplierId: string, quotationId: string): Promise<SupplierQuotationDetail> {
  return axios.get<SupplierQuotationDetail>(`${base(supplierId)}/${quotationId}`).then((r) => r.data);
}

// Fetches how many lines and postings a quotation has, one per tab
export function getSupplierQuotationCounts(supplierId: string, quotationId: string): Promise<SupplierQuotationCounts> {
  return axios.get<SupplierQuotationCounts>(`${base(supplierId)}/${quotationId}/counts`).then((r) => r.data);
}

// Records a draft quotation of the purchasing organization
export function createSupplierQuotation({
  supplierId,
  data,
}: {
  supplierId: string;
  data: SupplierQuotationPayload;
}): Promise<CreateResponse<CreatedSupplierQuotation>> {
  return axios.post<CreateResponse<CreatedSupplierQuotation>>(base(supplierId), data).then((r) => r.data);
}

// Updates a quotation's header
export function updateSupplierQuotation({
  supplierId,
  quotationId,
  data,
}: {
  supplierId: string;
  quotationId: string;
  data: Partial<SupplierQuotationPayload>;
}): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${base(supplierId)}/${quotationId}`, data).then((r) => r.data);
}

// Deletes a quotation with every posting and its prices
export function deleteSupplierQuotation({
  supplierId,
  quotationId,
}: {
  supplierId: string;
  quotationId: string;
}): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${base(supplierId)}/${quotationId}`).then((r) => r.data);
}

// Adds a line to a draft quotation
export function addSupplierQuotationItem({
  supplierId,
  quotationId,
  data,
}: {
  supplierId: string;
  quotationId: string;
  data: AddSupplierQuotationItemVars;
}): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`${base(supplierId)}/${quotationId}/items`, data).then((r) => r.data);
}

// Updates a line of a draft quotation
export function updateSupplierQuotationItem({
  supplierId,
  quotationId,
  itemId,
  data,
}: {
  supplierId: string;
  quotationId: string;
  itemId: string;
  data: SupplierQuotationItemPayload;
}): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${base(supplierId)}/${quotationId}/items/${itemId}`, data).then((r) => r.data);
}

// Removes a line from a draft quotation
export function removeSupplierQuotationItem({
  supplierId,
  quotationId,
  itemId,
}: {
  supplierId: string;
  quotationId: string;
  itemId: string;
}): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${base(supplierId)}/${quotationId}/items/${itemId}`).then((r) => r.data);
}

// Posts the quotation as the purchasing organization's prices
export function postSupplierQuotation({
  supplierId,
  quotationId,
}: {
  supplierId: string;
  quotationId: string;
}): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`${base(supplierId)}/${quotationId}/postings`).then((r) => r.data);
}

// Removes the quotation's posting, restoring the prices it replaced
export function removeSupplierQuotationPosting({
  supplierId,
  quotationId,
}: {
  supplierId: string;
  quotationId: string;
}): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${base(supplierId)}/${quotationId}/postings`).then((r) => r.data);
}
