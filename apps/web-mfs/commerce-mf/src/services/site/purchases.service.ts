import axios from '@vritti/quantum-ui/axios';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type {
  CreateDirectReceiptPayload,
  CreatedDirectReceipt,
  DirectReceiptOpenLine,
  DirectReceiptOpenLinesParams,
} from '@/schemas/direct-receipts';
import type { CreatedPurchaseSupplierBilling, CreatePurchaseSupplierBillingPayload } from '@/schemas/purchases';
import type {
  CreatedReceiveWithInvoice,
  ReceiveWithInvoiceDetail,
  ReceiveWithInvoiceOpenLine,
  ReceiveWithInvoiceOpenLinesParams,
  ReceiveWithInvoicePayload,
  UpdateReceiveWithInvoiceVars,
} from '@/schemas/receive-with-invoices';

const BASE = 'commerce-api/site/purchases';

// Fetches the supplier's released allocations at the site, on purchases of the purchasing org, a direct receipt may still
// receive
export function getDirectReceiptOpenLines({
  supplierId,
  purchasingOrganizationId,
}: DirectReceiptOpenLinesParams): Promise<DirectReceiptOpenLine[]> {
  return axios
    .get<DirectReceiptOpenLine[]>(`${BASE}/direct-receipts/open-lines`, {
      params: { supplierId, purchasingOrganizationId },
    })
    .then((r) => r.data);
}

// Drafts a goods receipt of what a supplier delivered against released allocations across open purchases
export function createDirectReceipt(data: CreateDirectReceiptPayload): Promise<CreateResponse<CreatedDirectReceipt>> {
  return axios.post<CreateResponse<CreatedDirectReceipt>>(`${BASE}/direct-receipts`, data).then((r) => r.data);
}

// Drafts a supplier invoice of the supplier's posted receipts on POs invoiced on their own
export function createPurchaseSupplierBilling(
  data: CreatePurchaseSupplierBillingPayload,
): Promise<CreateResponse<CreatedPurchaseSupplierBilling>> {
  return axios
    .post<CreateResponse<CreatedPurchaseSupplierBilling>>(`${BASE}/supplier-billing`, data)
    .then((r) => r.data);
}

// Fetches the supplier's allocations and order lines still open to a Receive with Invoice, a draft's own lines counting as open
export function getReceiveWithInvoiceOpenLines({
  supplierId,
  excludeInvoiceId,
}: ReceiveWithInvoiceOpenLinesParams): Promise<ReceiveWithInvoiceOpenLine[]> {
  return axios
    .get<ReceiveWithInvoiceOpenLine[]>(`${BASE}/receive-with-invoices/open-lines`, {
      params: { supplierId, excludeInvoiceId },
    })
    .then((r) => r.data);
}

// Drafts a Receive with Invoice: the receipts of its lines and the supplier invoice covering them
export function createReceiveWithInvoice(
  data: ReceiveWithInvoicePayload,
): Promise<CreateResponse<CreatedReceiveWithInvoice>> {
  return axios
    .post<CreateResponse<CreatedReceiveWithInvoice>>(`${BASE}/receive-with-invoices`, data)
    .then((r) => r.data);
}

// Fetches a Receive with Invoice by its supplier invoice
export function getReceiveWithInvoice(invoiceId: string): Promise<ReceiveWithInvoiceDetail> {
  return axios.get<ReceiveWithInvoiceDetail>(`${BASE}/receive-with-invoices/${invoiceId}`).then((r) => r.data);
}

// Replaces a draft Receive with Invoice with the invoice as entered now
export function updateReceiveWithInvoice({ invoiceId, data }: UpdateReceiveWithInvoiceVars): Promise<SuccessResponse> {
  return axios.put<SuccessResponse>(`${BASE}/receive-with-invoices/${invoiceId}`, data).then((r) => r.data);
}

// Posts a draft Receive with Invoice: its receipts land in stock and its invoice settles their cost
export function postReceiveWithInvoice(invoiceId: string): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`${BASE}/receive-with-invoices/${invoiceId}/post`).then((r) => r.data);
}

// Discards a draft Receive with Invoice with the receipts and deliveries it created
export function discardReceiveWithInvoice(invoiceId: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/receive-with-invoices/${invoiceId}`).then((r) => r.data);
}
