import axios from '@vritti/quantum-ui/axios';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type {
  AddSupplierBillingLineVars,
  CreateSupplierBillingPayload,
  InvoiceableGoodsReceipt,
  InvoiceableGoodsReceiptsParams,
  ReleaseSupplierBillingHoldVars,
  RemoveSupplierBillingLineVars,
  SendSupplierBillingEmailVars,
  SupplierBilling,
  SupplierBillingCounts,
  SupplierBillingDetail,
  SupplierBillingRef,
  SupplierBillingTableResponse,
  UpdateSupplierBillingLineVars,
  UpdateSupplierBillingVars,
} from '@/schemas/supplier-billing';

const supplierBase = (supplierId: string) => `commerce-api/site/suppliers/${supplierId}/billing`;

// Fetches the supplier's invoices at the session site
export function getSupplierBillingTable(supplierId: string): Promise<SupplierBillingTableResponse> {
  return axios.get<SupplierBillingTableResponse>(`${supplierBase(supplierId)}/table`).then((r) => r.data);
}

// Fetches one of the supplier's invoices with its lines and holds
export function getSupplierBilling(supplierId: string, invoiceId: string): Promise<SupplierBillingDetail> {
  return axios.get<SupplierBillingDetail>(`${supplierBase(supplierId)}/${invoiceId}`).then((r) => r.data);
}

// Fetches how many lines and holds one of the supplier's invoices has, one per tab
export function getSupplierBillingCounts(supplierId: string, invoiceId: string): Promise<SupplierBillingCounts> {
  return axios.get<SupplierBillingCounts>(`${supplierBase(supplierId)}/${invoiceId}/counts`).then((r) => r.data);
}

// Fetches the supplier's posted receipt batches at the session site with quantity left to invoice, oldest first
export function getInvoiceableGoodsReceipts(
  supplierId: string,
  params: InvoiceableGoodsReceiptsParams,
): Promise<InvoiceableGoodsReceipt[]> {
  return axios
    .get<InvoiceableGoodsReceipt[]>(`${supplierBase(supplierId)}/invoiceable-goods-receipts`, { params })
    .then((r) => r.data);
}

// Records a draft invoice from the supplier at the session site; the supplier travels in the URL, not the body
export function createSupplierBilling({ supplierId, ...data }: CreateSupplierBillingPayload): Promise<SupplierBilling> {
  return axios.post<CreateResponse<SupplierBilling>>(supplierBase(supplierId), data).then((r) => r.data.data);
}

// Updates an invoice's header through its supplier
export function updateSupplierBilling({ invoice, data }: UpdateSupplierBillingVars): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${supplierBase(invoice.supplierId)}/${invoice.id}`, data).then((r) => r.data);
}

// Posts a draft invoice through its supplier, setting the final cost of the stock it covers
export function postSupplierBilling(invoice: SupplierBillingRef): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`${supplierBase(invoice.supplierId)}/${invoice.id}/post`).then((r) => r.data);
}

// Emails a posted self-invoice with its PDF to the supplier, or to the given address
export function sendSupplierBillingEmail({ invoice, email }: SendSupplierBillingEmailVars): Promise<SuccessResponse> {
  return axios
    .post<SuccessResponse>(`${supplierBase(invoice.supplierId)}/${invoice.id}/send-email`, { email: email || null })
    .then((r) => r.data);
}

// Downloads a posted self-invoice as a PDF
export function downloadSupplierBillingPdf(invoice: SupplierBillingRef): Promise<Blob> {
  return axios
    .get<Blob>(`${supplierBase(invoice.supplierId)}/${invoice.id}/pdf`, { responseType: 'blob' })
    .then((r) => r.data);
}

// Adds an item or charge line to an invoice through its supplier
export function addSupplierBillingLine({ invoice, data }: AddSupplierBillingLineVars): Promise<SuccessResponse> {
  return axios
    .post<SuccessResponse>(`${supplierBase(invoice.supplierId)}/${invoice.id}/lines`, data)
    .then((r) => r.data);
}

// Updates a line of an invoice through its supplier
export function updateSupplierBillingLine({
  invoice,
  lineId,
  data,
}: UpdateSupplierBillingLineVars): Promise<SuccessResponse> {
  return axios
    .patch<SuccessResponse>(`${supplierBase(invoice.supplierId)}/${invoice.id}/lines/${lineId}`, data)
    .then((r) => r.data);
}

// Removes a line from an invoice through its supplier
export function removeSupplierBillingLine({
  invoice,
  lineId,
}: RemoveSupplierBillingLineVars): Promise<SuccessResponse> {
  return axios
    .delete<SuccessResponse>(`${supplierBase(invoice.supplierId)}/${invoice.id}/lines/${lineId}`)
    .then((r) => r.data);
}

// Releases an open hold on an invoice through its supplier, recording why
export function releaseSupplierBillingHold({
  invoice,
  holdId,
  reason,
}: ReleaseSupplierBillingHoldVars): Promise<SuccessResponse> {
  return axios
    .post<SuccessResponse>(`${supplierBase(invoice.supplierId)}/${invoice.id}/holds/${holdId}/release`, { reason })
    .then((r) => r.data);
}

// Fetches the invoices with a line on a purchase order of the session site
export function getPurchaseOrderBillingTable(purchaseOrderId: string): Promise<SupplierBillingTableResponse> {
  return axios
    .get<SupplierBillingTableResponse>(`commerce-api/site/purchase-orders/${purchaseOrderId}/billing/table`)
    .then((r) => r.data);
}
