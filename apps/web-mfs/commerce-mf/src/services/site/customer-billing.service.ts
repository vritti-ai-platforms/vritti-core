import axios from '@vritti/quantum-ui/axios';
import type {
  CustomerBillingDetail,
  CustomerBillingTableResponse,
  CustomerBillingView,
} from '@/schemas/customer-billing';

const BASE = 'commerce-api/site/customer-billing';

// Fetches one page of the invoices the site issued or received
export function getCustomerBillingTable(view: CustomerBillingView): Promise<CustomerBillingTableResponse> {
  return axios.get<CustomerBillingTableResponse>(`${BASE}/table`, { params: { view } }).then((r) => r.data);
}

// Fetches an invoice with its lines, taxes and source
export function getCustomerBilling(id: string): Promise<CustomerBillingDetail> {
  return axios.get<CustomerBillingDetail>(`${BASE}/${id}`).then((r) => r.data);
}

// Downloads an invoice as a PDF
export function downloadCustomerBillingPdf(id: string): Promise<Blob> {
  return axios.get<Blob>(`${BASE}/${id}/invoice.pdf`, { responseType: 'blob' }).then((r) => r.data);
}
