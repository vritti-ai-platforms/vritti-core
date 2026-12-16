import axios from '@vritti/quantum-ui/axios';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type {
  LeSalesInvoiceDetail,
  LeSalesInvoiceView,
  RecordSettlementData,
  SalesInvoicesTableResponse,
  SetEInvoiceData,
} from '@/schemas/sales-invoices';

const BASE = 'commerce-api/le/sales-invoices';

// Records a settlement of an invoice another of our companies owes, on both companies' books
export function createSalesInvoiceSettlement({
  id,
  ...data
}: RecordSettlementData & { id: string }): Promise<CreateResponse<{ id: string }>> {
  return axios.post<CreateResponse<{ id: string }>>(`${BASE}/${id}/settlements`, data).then((r) => r.data);
}

// Records the tax authority's e-invoice reference on an invoice or credit note
export function setSalesInvoiceEInvoice({ id, ...data }: SetEInvoiceData & { id: string }): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${id}/e-invoice`, data).then((r) => r.data);
}

// Fetches an invoice with its lines, taxes, credit notes and settlements
export function getLeSalesInvoice(id: string): Promise<LeSalesInvoiceDetail> {
  return axios.get<LeSalesInvoiceDetail>(`${BASE}/${id}`).then((r) => r.data);
}

// Fetches one page of the legal entity's invoices, those raised to it, or those waiting for an e-invoice reference
export function getLeSalesInvoicesTable(view: LeSalesInvoiceView): Promise<SalesInvoicesTableResponse> {
  return axios.get<SalesInvoicesTableResponse>(`${BASE}/table`, { params: { view } }).then((r) => r.data);
}

// Downloads an invoice or credit note as a PDF
export function downloadLeSalesInvoicePdf(id: string): Promise<Blob> {
  return axios.get<Blob>(`${BASE}/${id}/invoice.pdf`, { responseType: 'blob' }).then((r) => r.data);
}
