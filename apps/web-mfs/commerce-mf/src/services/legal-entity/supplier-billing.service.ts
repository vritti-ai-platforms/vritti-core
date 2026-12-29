import axios from '@vritti/quantum-ui/axios';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { InvoiceableDeliveryCost } from '@/schemas/delivery-costs';
import type {
  AddSupplierBillingLineVars,
  CreateSupplierBillingPayload,
  InvoiceableGoodsReceipt,
  InvoiceableGoodsReceiptsParams,
  InvoiceableImports,
  InvoiceableOrderLine,
  RefuseSupplierBillingLineVars,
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

const BASE = 'commerce-api/le/supplier-billing';

// Fetches the invoices of the legal entity's sites for the data table, narrowed by the table's saved context
export function getSupplierBillingTable(): Promise<SupplierBillingTableResponse> {
  return axios.get<SupplierBillingTableResponse>(`${BASE}/table`).then((r) => r.data);
}

// Fetches an invoice with its lines and holds
export function getSupplierBilling(invoiceId: string): Promise<SupplierBillingDetail> {
  return axios.get<SupplierBillingDetail>(`${BASE}/${invoiceId}`).then((r) => r.data);
}

// Fetches how many lines and holds an invoice has, one per tab
export function getSupplierBillingCounts(invoiceId: string): Promise<SupplierBillingCounts> {
  return axios.get<SupplierBillingCounts>(`${BASE}/${invoiceId}/counts`).then((r) => r.data);
}

// Fetches a supplier's posted receipt batches at one of the legal entity's sites with quantity left to invoice
export function getInvoiceableGoodsReceipts(
  supplierId: string,
  siteId: string,
  params: InvoiceableGoodsReceiptsParams,
): Promise<InvoiceableGoodsReceipt[]> {
  return axios
    .get<InvoiceableGoodsReceipt[]>(`${BASE}/invoiceable-goods-receipts/sites/${siteId}`, {
      params: { supplierId, ...params },
    })
    .then((r) => r.data);
}

// Fetches a supplier's order lines at one of the legal entity's sites that can be billed before the goods come
export function getInvoiceableOrderLines(supplierId: string, siteId: string): Promise<InvoiceableOrderLine[]> {
  return axios
    .get<InvoiceableOrderLine[]>(`${BASE}/invoiceable-order-lines/sites/${siteId}`, { params: { supplierId } })
    .then((r) => r.data);
}

// Fetches what goods receipts took of freight, insurance and customs that an invoice can settle
export function getInvoiceableDeliveryCosts(invoiceId: string): Promise<InvoiceableDeliveryCost[]> {
  return axios.get<InvoiceableDeliveryCost[]>(`${BASE}/${invoiceId}/invoiceable-delivery-costs`).then((r) => r.data);
}

// Fetches what of imports an invoice can charge
export function getInvoiceableImports(invoiceId: string): Promise<InvoiceableImports> {
  return axios.get<InvoiceableImports>(`${BASE}/${invoiceId}/invoiceable-imports`).then((r) => r.data);
}

// Records a draft invoice from a supplier at one of the legal entity's sites
export function createSupplierBilling(data: CreateSupplierBillingPayload): Promise<SupplierBilling> {
  return axios.post<CreateResponse<SupplierBilling>>(BASE, data).then((r) => r.data.data);
}

// Updates an invoice's header
export function updateSupplierBilling({ invoice, data }: UpdateSupplierBillingVars): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${invoice.id}`, data).then((r) => r.data);
}

// Posts a draft invoice, setting the final cost of the stock it covers
export function postSupplierBilling(invoice: SupplierBillingRef): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`${BASE}/${invoice.id}/post`).then((r) => r.data);
}

// Cancels an invoice, reversing its costing and invoiced quantities when it was posted
export function cancelSupplierBilling(invoice: SupplierBillingRef): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`${BASE}/${invoice.id}/cancel`).then((r) => r.data);
}

// Deletes a draft invoice
export function deleteSupplierBilling(invoice: SupplierBillingRef): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/${invoice.id}`).then((r) => r.data);
}

// Emails a posted self-invoice with its PDF to the supplier, or to the given address
export function sendSupplierBillingEmail({ invoice, email }: SendSupplierBillingEmailVars): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`${BASE}/${invoice.id}/send-email`, { email: email || null }).then((r) => r.data);
}

// Downloads a posted self-invoice as a PDF
export function downloadSupplierBillingPdf(invoice: SupplierBillingRef): Promise<Blob> {
  return axios.get<Blob>(`${BASE}/${invoice.id}/pdf`, { responseType: 'blob' }).then((r) => r.data);
}

// Adds an item or charge line to an invoice
export function addSupplierBillingLine({ invoice, data }: AddSupplierBillingLineVars): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`${BASE}/${invoice.id}/lines`, data).then((r) => r.data);
}

// Updates a line of an invoice
export function updateSupplierBillingLine({
  invoice,
  lineId,
  data,
}: UpdateSupplierBillingLineVars): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${invoice.id}/lines/${lineId}`, data).then((r) => r.data);
}

// Refuses what a line bills of goods not received, or keeps it waiting for them
export function refuseSupplierBillingLine({
  invoice,
  lineId,
  isRefused,
}: RefuseSupplierBillingLineVars): Promise<SuccessResponse> {
  return axios
    .patch<SuccessResponse>(`${BASE}/${invoice.id}/lines/${lineId}/refused`, { isRefused })
    .then((r) => r.data);
}

// Removes a line from an invoice
export function removeSupplierBillingLine({
  invoice,
  lineId,
}: RemoveSupplierBillingLineVars): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/${invoice.id}/lines/${lineId}`).then((r) => r.data);
}

// Releases an open hold on an invoice, recording why
export function releaseSupplierBillingHold({
  invoice,
  holdId,
  reason,
}: ReleaseSupplierBillingHoldVars): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`${BASE}/${invoice.id}/holds/${holdId}/release`, { reason }).then((r) => r.data);
}

// Fetches the invoices with a line on a purchase order of one of the legal entity's sites
export function getPurchaseOrderBillingTable(purchaseOrderId: string): Promise<SupplierBillingTableResponse> {
  return axios
    .get<SupplierBillingTableResponse>(`commerce-api/le/purchase-orders/${purchaseOrderId}/billing/table`)
    .then((r) => r.data);
}
