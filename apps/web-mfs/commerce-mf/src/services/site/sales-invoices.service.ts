import axios from '@vritti/quantum-ui/axios';
import type { SalesInvoiceDetail, SalesInvoicesTableResponse, SalesInvoiceView } from '@/schemas/sales-invoices';

const BASE = 'commerce-api/site/sales-invoices';

// Fetches one page of the invoices the site issued or received
export function getSalesInvoicesTable(view: SalesInvoiceView): Promise<SalesInvoicesTableResponse> {
  return axios.get<SalesInvoicesTableResponse>(`${BASE}/table`, { params: { view } }).then((r) => r.data);
}

// Fetches an invoice with its lines, taxes and source
export function getSalesInvoice(id: string): Promise<SalesInvoiceDetail> {
  return axios.get<SalesInvoiceDetail>(`${BASE}/${id}`).then((r) => r.data);
}

// Downloads an invoice as a PDF
export function downloadSalesInvoicePdf(id: string): Promise<Blob> {
  return axios.get<Blob>(`${BASE}/${id}/invoice.pdf`, { responseType: 'blob' }).then((r) => r.data);
}
