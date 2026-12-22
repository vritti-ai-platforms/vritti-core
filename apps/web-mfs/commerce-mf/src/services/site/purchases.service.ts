import axios from '@vritti/quantum-ui/axios';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type {
  CreateDirectReceiptPayload,
  CreatedDirectReceipt,
  DirectReceiptOpenLine,
  DirectReceiptOpenLinesParams,
} from '@/schemas/direct-receipts';
import type {
  AddPurchaseItemPayload,
  BulkAddPurchaseItemsPayload,
  BulkRemovePurchaseItemsPayload,
  CancelPurchasePayload,
  ChangePurchaseNotesPayload,
  CreatedPurchase,
  CreatedPurchaseItems,
  CreatedPurchaseRecord,
  CreatedPurchaseSupplierBilling,
  CreatePurchaseSupplierBillingPayload,
  CreateSitePurchasePayload,
  PurchaseActions,
  PurchaseCounts,
  PurchaseDetail,
  PurchaseItemAllocationsTableResponse,
  PurchaseItemCandidatesTableResponse,
  PurchaseItemCounts,
  PurchaseItemDocumentsTableResponse,
  PurchaseItemFacets,
  PurchaseItemProgressSummary,
  PurchaseItemRef,
  PurchaseItemSiteStock,
  PurchaseItemsTableResponse,
  PurchaseItemView,
  PurchaseOwnership,
  PurchaseProgressSummary,
  PurchaseRefPayload,
  PurchaseSupplierDocuments,
  PurchaseSupplierSummary,
  PurchasesTableResponse,
  SetPurchaseItemsNeededByPayload,
  UpdatePurchaseItemPayload,
} from '@/schemas/purchases';
import type {
  CreatedReceiveWithInvoice,
  ReceiveWithInvoiceDetail,
  ReceiveWithInvoiceOpenLine,
  ReceiveWithInvoiceOpenLinesParams,
  ReceiveWithInvoicePayload,
  UpdateReceiveWithInvoiceVars,
} from '@/schemas/receive-with-invoices';

const BASE = 'commerce-api/site/purchases';

// One purchase's API path in this workspace
export function purchasePath(id: string): string {
  return `${BASE}/${id}`;
}

// Fetches one page of the purchases the site raised, or of those whose items are for it
export function getPurchasesTable(ownership: PurchaseOwnership | undefined): Promise<PurchasesTableResponse> {
  return axios
    .get<PurchasesTableResponse>(`${BASE}/table`, { params: ownership ? { ownership } : {} })
    .then((r) => r.data);
}

// Raises a purchase for the site, bought by one of the purchasing organizations serving it
export function createPurchase(data: CreateSitePurchasePayload): Promise<CreateResponse<CreatedPurchase>> {
  return axios.post<CreateResponse<CreatedPurchase>>(BASE, data).then((r) => r.data);
}

// Fetches a purchase's header
export function getPurchase(id: string): Promise<PurchaseDetail> {
  return axios.get<PurchaseDetail>(`${BASE}/${id}`).then((r) => r.data);
}

// Fetches how many item lines, suppliers and requested quotations a purchase has
export function getPurchaseCounts(id: string): Promise<PurchaseCounts> {
  return axios.get<PurchaseCounts>(`${BASE}/${id}/counts`).then((r) => r.data);
}

// Fetches how far a purchase's items have got and where it stands as a whole
export function getPurchaseProgress(id: string): Promise<PurchaseProgressSummary> {
  return axios.get<PurchaseProgressSummary>(`${BASE}/${id}/progress`).then((r) => r.data);
}

// Fetches what the site may do with a purchase and why the rest is blocked
export function getPurchaseActions(id: string): Promise<PurchaseActions> {
  return axios.get<PurchaseActions>(`${BASE}/${id}/actions`).then((r) => r.data);
}

// Fetches one page of a purchase's items with how far each has got
export function getPurchaseItemsTable(id: string): Promise<PurchaseItemsTableResponse> {
  return axios.get<PurchaseItemsTableResponse>(`${BASE}/${id}/items/table`).then((r) => r.data);
}

// Fetches one purchase item as its own page shows it
export function getPurchaseItem(id: string, itemId: string): Promise<PurchaseItemView> {
  return axios.get<PurchaseItemView>(`${BASE}/${id}/items/${itemId}`).then((r) => r.data);
}

// Fetches one page of a purchase item's allocations
export function getPurchaseItemAllocationsTable(
  id: string,
  itemId: string,
): Promise<PurchaseItemAllocationsTableResponse> {
  return axios
    .get<PurchaseItemAllocationsTableResponse>(`${BASE}/${id}/items/${itemId}/allocations/table`)
    .then((r) => r.data);
}

// Fetches one page of the document lines that move a purchase item
export function getPurchaseItemDocumentsTable(id: string, itemId: string): Promise<PurchaseItemDocumentsTableResponse> {
  return axios
    .get<PurchaseItemDocumentsTableResponse>(`${BASE}/${id}/items/${itemId}/documents/table`)
    .then((r) => r.data);
}

// Fetches one page of the items the site carries that a purchase it raised does not hold yet
export function getPurchaseItemCandidatesTable(id: string): Promise<PurchaseItemCandidatesTableResponse> {
  return axios.get<PurchaseItemCandidatesTableResponse>(`${BASE}/${id}/items/candidates/table`).then((r) => r.data);
}

// Counts the site's items on a purchase in each bucket of the items table
export function getPurchaseItemFacets(id: string): Promise<PurchaseItemFacets> {
  return axios.get<PurchaseItemFacets>(`${BASE}/${id}/items/facets`).then((r) => r.data);
}

// Fetches the counts a purchase item's page labels its tabs with
export function getPurchaseItemCounts(id: string, itemId: string): Promise<PurchaseItemCounts> {
  return axios.get<PurchaseItemCounts>(`${BASE}/${id}/items/${itemId}/counts`).then((r) => r.data);
}

// Fetches how far a purchase item has got, in all and per supplier
export function getPurchaseItemProgress(id: string, itemId: string): Promise<PurchaseItemProgressSummary> {
  return axios.get<PurchaseItemProgressSummary>(`${BASE}/${id}/items/${itemId}/progress`).then((r) => r.data);
}

// Fetches a purchase item's stock at the site, null while the site does not carry it
export function getPurchaseItemSiteStock(id: string, itemId: string): Promise<PurchaseItemSiteStock | null> {
  return axios.get<PurchaseItemSiteStock | null>(`${BASE}/${id}/items/${itemId}/site-stock`).then((r) => r.data);
}

// Fetches the documents of each supplier on a purchase that the site sees
export function getPurchaseDocuments(id: string): Promise<PurchaseSupplierDocuments[]> {
  return axios.get<PurchaseSupplierDocuments[]>(`${BASE}/${id}/documents`).then((r) => r.data);
}

// Fetches one row per supplier the site's items on a purchase are allocated to, with how far its allocations got
export function getPurchaseSuppliers(id: string): Promise<PurchaseSupplierSummary[]> {
  return axios.get<PurchaseSupplierSummary[]>(`${BASE}/${id}/suppliers`).then((r) => r.data);
}

// Changes the notes of a purchase the site raised
export function changePurchaseNotes({ id, ...data }: ChangePurchaseNotesPayload): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${id}/notes`, data).then((r) => r.data);
}

// Cancels a purchase the site raised, recording why
export function cancelPurchase({ id, reason }: CancelPurchasePayload): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`${BASE}/${id}/cancel`, { reason }).then((r) => r.data);
}

// Sends a purchase the site raised to the purchasing organization for approval
export function submitPurchase({ id }: PurchaseRefPayload): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`${BASE}/${id}/submit`).then((r) => r.data);
}

// Takes a submitted purchase the site raised back to a draft
export function withdrawPurchase({ id }: PurchaseRefPayload): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`${BASE}/${id}/withdraw`).then((r) => r.data);
}

// Adds an item the purchase does not have yet, needed at the site
export function addPurchaseItem({
  id,
  ...data
}: AddPurchaseItemPayload): Promise<CreateResponse<CreatedPurchaseRecord>> {
  return axios.post<CreateResponse<CreatedPurchaseRecord>>(`${BASE}/${id}/items`, data).then((r) => r.data);
}

// Adds many items to a purchase at once, each a new line needed at the site
export function bulkAddPurchaseItems({
  id,
  ...data
}: BulkAddPurchaseItemsPayload): Promise<CreateResponse<CreatedPurchaseItems>> {
  return axios.post<CreateResponse<CreatedPurchaseItems>>(`${BASE}/${id}/items/bulk`, data).then((r) => r.data);
}

// Updates an item of a purchase while it has no allocations and is not released
export function updatePurchaseItem({ id, itemId, ...data }: UpdatePurchaseItemPayload): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${id}/items/${itemId}`, data).then((r) => r.data);
}

// Removes an item from a purchase while it has no allocations and is not released
export function removePurchaseItem({ id, itemId }: PurchaseItemRef): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/${id}/items/${itemId}`).then((r) => r.data);
}

// Removes many items from a purchase in one call
export function bulkRemovePurchaseItems({ id, itemIds }: BulkRemovePurchaseItemsPayload): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`${BASE}/${id}/items/bulk-delete`, { itemIds }).then((r) => r.data);
}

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

// Sets or clears the needed-by date of many of a purchase's items at once
export function setPurchaseItemsNeededBy({ id, ...data }: SetPurchaseItemsNeededByPayload): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${id}/items/needed-by`, data).then((r) => r.data);
}
