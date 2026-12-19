import axios from '@vritti/quantum-ui/axios';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type {
  CustomerBillingTableResponse,
  LeCustomerBillingDetail,
  LeCustomerBillingView,
  RecordSettlementData,
  SetEInvoiceData,
} from '@/schemas/customer-billing';

const BASE = 'commerce-api/le/customer-billing';

// Records a settlement of an invoice another of our companies owes, on both companies' books
export function createCustomerBillingSettlement({
  id,
  ...data
}: RecordSettlementData & { id: string }): Promise<CreateResponse<{ id: string }>> {
  return axios.post<CreateResponse<{ id: string }>>(`${BASE}/${id}/settlements`, data).then((r) => r.data);
}

// Records the tax authority's e-invoice reference on an invoice or credit note
export function setCustomerBillingEInvoice({
  id,
  ...data
}: SetEInvoiceData & { id: string }): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${id}/e-invoice`, data).then((r) => r.data);
}

// Fetches an invoice with its lines, taxes, credit notes and settlements
export function getLeCustomerBilling(id: string): Promise<LeCustomerBillingDetail> {
  return axios.get<LeCustomerBillingDetail>(`${BASE}/${id}`).then((r) => r.data);
}

// Fetches one page of the legal entity's invoices, those raised to it, or those waiting for an e-invoice reference
export function getLeCustomerBillingTable(view: LeCustomerBillingView): Promise<CustomerBillingTableResponse> {
  return axios.get<CustomerBillingTableResponse>(`${BASE}/table`, { params: { view } }).then((r) => r.data);
}

// Downloads an invoice or credit note as a PDF
export function downloadLeCustomerBillingPdf(id: string): Promise<Blob> {
  return axios.get<Blob>(`${BASE}/${id}/invoice.pdf`, { responseType: 'blob' }).then((r) => r.data);
}
