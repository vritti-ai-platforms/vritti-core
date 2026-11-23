import axios from '@vritti/quantum-ui/axios';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type {
  CreateDirectReceiptPayload,
  CreatedDirectReceipt,
  DirectReceiptOpenLine,
  DirectReceiptOpenLinesParams,
} from '@/schemas/direct-receipts';
import type {
  AddPurchaseAllocationPayload,
  AddPurchaseAllocationsFromQuotationPayload,
  AddPurchaseItemPayload,
  BulkAddPurchaseItemsPayload,
  BulkRemovePurchaseItemsPayload,
  CancelPurchasePayload,
  ChangePurchaseMinQuotationsPayload,
  ChangePurchaseNotesPayload,
  ClosePurchasePayload,
  CreatedPurchase,
  CreatedPurchaseItems,
  CreatedPurchaseRecord,
  CreatedPurchaseSupplierInvoice,
  CreatePurchasePayload,
  CreatePurchaseSupplierInvoicePayload,
  DisablePurchaseQuotationsPayload,
  EnablePurchaseQuotationsPayload,
  OrderListedPurchaseItemsPayload,
  PurchaseActions,
  PurchaseAllocationRef,
  PurchaseCounts,
  PurchaseDetail,
  PurchaseItemAllocationsTableResponse,
  PurchaseItemCandidatesTableResponse,
  PurchaseItemComparisonTableResponse,
  PurchaseItemCounts,
  PurchaseItemDocumentsTableResponse,
  PurchaseItemFacets,
  PurchaseItemIdsPayload,
  PurchaseItemListTableResponse,
  PurchaseItemProgressSummary,
  PurchaseItemQuotesTableResponse,
  PurchaseItemRef,
  PurchaseItemSiteStock,
  PurchaseItemsTableResponse,
  PurchaseItemView,
  PurchaseProgressSummary,
  PurchaseQuotationsTableResponse,
  PurchaseReleasePreview,
  PurchaseSettingsRow,
  PurchaseSupplierDocuments,
  PurchaseSupplierSummary,
  PurchasesTableResponse,
  ReleaseListedPurchaseItemsPayload,
  ReleasePurchaseItemsPayload,
  RequestedPurchaseQuotation,
  RequestPurchaseQuotationPayload,
  UpdatePurchaseAllocationPayload,
  UpdatePurchaseItemPayload,
  UpdatePurchaseSettingsPayload,
} from '@/schemas/purchases';
import type {
  CreatedReceiveWithInvoice,
  ReceiveWithInvoiceDetail,
  ReceiveWithInvoiceOpenLine,
  ReceiveWithInvoiceOpenLinesParams,
  ReceiveWithInvoicePayload,
  UpdateReceiveWithInvoiceVars,
} from '@/schemas/receive-with-invoices';

const BASE = 'commerce-api/le/purchases';

// Fetches the purchases of the site picked in the table's context for the data table
export function getPurchasesTable(): Promise<PurchasesTableResponse> {
  return axios.get<PurchasesTableResponse>(`${BASE}/table`).then((r) => r.data);
}

// One page of the item list: every allocation of the items on the legal entity's Open purchases, an item without one as its own row
export function getPurchaseItemListTable(): Promise<PurchaseItemListTableResponse> {
  return axios.get<PurchaseItemListTableResponse>(`${BASE}/items/table`).then((r) => r.data);
}

// Creates a purchase at one of the legal entity's sites
export function createPurchase(data: CreatePurchasePayload): Promise<CreateResponse<CreatedPurchase>> {
  return axios.post<CreateResponse<CreatedPurchase>>(BASE, data).then((r) => r.data);
}

// Fetches a purchase's header: its counts, progress, where it stands, the actions it offers and why others are blocked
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

// Fetches the actions a purchase offers and why the others are blocked
export function getPurchaseActions(id: string): Promise<PurchaseActions> {
  return axios.get<PurchaseActions>(`${BASE}/${id}/actions`).then((r) => r.data);
}

// Fetches one page of a purchase's items with how far each has got
export function getPurchaseItemsTable(id: string): Promise<PurchaseItemsTableResponse> {
  return axios.get<PurchaseItemsTableResponse>(`${BASE}/${id}/items/table`).then((r) => r.data);
}

// One page of the items the purchase's site carries that the purchase does not hold yet, to add from
export function getPurchaseItemCandidatesTable(id: string): Promise<PurchaseItemCandidatesTableResponse> {
  return axios.get<PurchaseItemCandidatesTableResponse>(`${BASE}/${id}/items/candidates/table`).then((r) => r.data);
}

// Counts a purchase's items in each bucket of the items table
export function getPurchaseItemFacets(id: string): Promise<PurchaseItemFacets> {
  return axios.get<PurchaseItemFacets>(`${BASE}/${id}/items/facets`).then((r) => r.data);
}

// Fetches one purchase item as its own page shows it
export function getPurchaseItem(id: string, itemId: string): Promise<PurchaseItemView> {
  return axios.get<PurchaseItemView>(`${BASE}/${id}/items/${itemId}`).then((r) => r.data);
}

// Fetches the counts a purchase item's page labels its tabs with
export function getPurchaseItemCounts(id: string, itemId: string): Promise<PurchaseItemCounts> {
  return axios.get<PurchaseItemCounts>(`${BASE}/${id}/items/${itemId}/counts`).then((r) => r.data);
}

// Fetches how far a purchase item has got, in all and per supplier
export function getPurchaseItemProgress(id: string, itemId: string): Promise<PurchaseItemProgressSummary> {
  return axios.get<PurchaseItemProgressSummary>(`${BASE}/${id}/items/${itemId}/progress`).then((r) => r.data);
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

// Fetches one page of the quotation lines quoting a purchase item
export function getPurchaseItemQuotesTable(id: string, itemId: string): Promise<PurchaseItemQuotesTableResponse> {
  return axios.get<PurchaseItemQuotesTableResponse>(`${BASE}/${id}/items/${itemId}/quotes/table`).then((r) => r.data);
}

// Fetches one page of the document lines that move a purchase item
export function getPurchaseItemDocumentsTable(id: string, itemId: string): Promise<PurchaseItemDocumentsTableResponse> {
  return axios
    .get<PurchaseItemDocumentsTableResponse>(`${BASE}/${id}/items/${itemId}/documents/table`)
    .then((r) => r.data);
}

// Fetches a purchase item's stock at the purchase's site, null while the site does not carry it
export function getPurchaseItemSiteStock(id: string, itemId: string): Promise<PurchaseItemSiteStock | null> {
  return axios.get<PurchaseItemSiteStock | null>(`${BASE}/${id}/items/${itemId}/site-stock`).then((r) => r.data);
}

// Fetches one page of a purchase's items with the quotation lines that quote each
export function getPurchaseItemComparison(id: string): Promise<PurchaseItemComparisonTableResponse> {
  return axios.get<PurchaseItemComparisonTableResponse>(`${BASE}/${id}/items/comparison`).then((r) => r.data);
}

// Fetches one page of the quotations linked to a purchase, without their lines
export function getPurchaseQuotationsTable(id: string): Promise<PurchaseQuotationsTableResponse> {
  return axios.get<PurchaseQuotationsTableResponse>(`${BASE}/${id}/quotations/table`).then((r) => r.data);
}

// Fetches the documents of every supplier of a purchase
export function getPurchaseDocuments(id: string): Promise<PurchaseSupplierDocuments[]> {
  return axios.get<PurchaseSupplierDocuments[]>(`${BASE}/${id}/documents`).then((r) => r.data);
}

// Fetches one row per supplier a purchase's items are allocated to, with how far its allocations got and its POs
export function getPurchaseSuppliers(id: string): Promise<PurchaseSupplierSummary[]> {
  return axios.get<PurchaseSupplierSummary[]>(`${BASE}/${id}/suppliers`).then((r) => r.data);
}

// Changes an open purchase's notes
export function changePurchaseNotes({ id, ...data }: ChangePurchaseNotesPayload): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${id}/notes`, data).then((r) => r.data);
}

// Requires quotations on a purchase none of whose items is released yet
export function enablePurchaseQuotations({ id, ...data }: EnablePurchaseQuotationsPayload): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`${BASE}/${id}/quotations/enable`, data).then((r) => r.data);
}

// Stops requiring quotations on an open purchase, recording why
export function disablePurchaseQuotations({ id, ...data }: DisablePurchaseQuotationsPayload): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`${BASE}/${id}/quotations/disable`, data).then((r) => r.data);
}

// Changes how many posted quotations each item needs before it is released
export function changePurchaseMinQuotations({
  id,
  ...data
}: ChangePurchaseMinQuotationsPayload): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${id}/quotations/minimum`, data).then((r) => r.data);
}

// Cancels a purchase, recording why
export function cancelPurchase({ id, reason }: CancelPurchasePayload): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`${BASE}/${id}/cancel`, { reason }).then((r) => r.data);
}

// Closes a purchase for receiving: what is still open on its POs comes off them and nothing more is expected
export function closePurchase({ id, ...data }: ClosePurchasePayload): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`${BASE}/${id}/close`, data).then((r) => r.data);
}

// Deletes a purchase none of whose items is released, with its items
export function deletePurchase(id: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/${id}`).then((r) => r.data);
}

// Adds an item the purchase does not have yet to its items
export function addPurchaseItem({
  id,
  ...data
}: AddPurchaseItemPayload): Promise<CreateResponse<CreatedPurchaseRecord>> {
  return axios.post<CreateResponse<CreatedPurchaseRecord>>(`${BASE}/${id}/items`, data).then((r) => r.data);
}

// Adds many items to a purchase at once, each a new line
export function bulkAddPurchaseItems({
  id,
  ...data
}: BulkAddPurchaseItemsPayload): Promise<CreateResponse<CreatedPurchaseItems>> {
  return axios.post<CreateResponse<CreatedPurchaseItems>>(`${BASE}/${id}/items/bulk`, data).then((r) => r.data);
}

// Updates an item of a purchase's items
export function updatePurchaseItem({ id, itemId, ...data }: UpdatePurchaseItemPayload): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${id}/items/${itemId}`, data).then((r) => r.data);
}

// Removes an item from a purchase's items
export function removePurchaseItem({ id, itemId }: PurchaseItemRef): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/${id}/items/${itemId}`).then((r) => r.data);
}

// Removes many items from a purchase in one call
export function bulkRemovePurchaseItems({ id, itemIds }: BulkRemovePurchaseItemsPayload): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/${id}/items`, { data: { itemIds } }).then((r) => r.data);
}

// Opens a draft quotation for a supplier with one line per purchase item still to allocate
export function requestPurchaseQuotation({
  id,
  supplierId,
}: RequestPurchaseQuotationPayload): Promise<CreateResponse<RequestedPurchaseQuotation>> {
  return axios
    .post<CreateResponse<RequestedPurchaseQuotation>>(`${BASE}/${id}/quotations`, { supplierId })
    .then((r) => r.data);
}

// Allocates part of an unreleased item to a supplier
export function addPurchaseAllocation({
  id,
  ...data
}: AddPurchaseAllocationPayload): Promise<CreateResponse<CreatedPurchaseRecord>> {
  return axios.post<CreateResponse<CreatedPurchaseRecord>>(`${BASE}/${id}/allocations`, data).then((r) => r.data);
}

// Allocates what is still to allocate of items from posted quotation lines, or from every line of a quotation
export function addPurchaseAllocationsFromQuotation({
  id,
  ...data
}: AddPurchaseAllocationsFromQuotationPayload): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`${BASE}/${id}/allocations/from-quotation`, data).then((r) => r.data);
}

// Updates an allocation while its item is not released
export function updatePurchaseAllocation({
  id,
  allocationId,
  ...data
}: UpdatePurchaseAllocationPayload): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${id}/allocations/${allocationId}`, data).then((r) => r.data);
}

// Removes an allocation while its item is not released
export function removePurchaseAllocation({ id, allocationId }: PurchaseAllocationRef): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/${id}/allocations/${allocationId}`).then((r) => r.data);
}

// Releases fully allocated items for ordering: ordered ones join their suppliers' open draft POs
export function releasePurchaseItems({ id, ...data }: ReleasePurchaseItemsPayload): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`${BASE}/${id}/items/release`, data).then((r) => r.data);
}

// Takes released items back to allocating while nothing of them is past a draft PO
export function unreleasePurchaseItems({ id, itemIds }: PurchaseItemIdsPayload): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`${BASE}/${id}/items/unrelease`, { itemIds }).then((r) => r.data);
}

// Releases items picked on the item list for ordering, across their purchases
export function releaseListedPurchaseItems(data: ReleaseListedPurchaseItemsPayload): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`${BASE}/items/release`, data).then((r) => r.data);
}

// Puts released allocations picked on the item list onto their suppliers' open draft POs
export function orderListedPurchaseItems(data: OrderListedPurchaseItemsPayload): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`${BASE}/items/order`, data).then((r) => r.data);
}

// Previews which draft POs releasing items joins or makes, the rates it needs and what keeps each item back
export function getPurchaseReleasePreview({ id, itemIds }: PurchaseItemIdsPayload): Promise<PurchaseReleasePreview> {
  return axios.post<PurchaseReleasePreview>(`${BASE}/${id}/items/release-preview`, { itemIds }).then((r) => r.data);
}

// Fetches the supplier's released allocations at one of the legal entity's sites a direct receipt may still receive
export function getDirectReceiptOpenLines({
  supplierId,
  siteId,
}: DirectReceiptOpenLinesParams): Promise<DirectReceiptOpenLine[]> {
  return axios
    .get<DirectReceiptOpenLine[]>(`${BASE}/direct-receipts/open-lines/sites/${siteId}`, { params: { supplierId } })
    .then((r) => r.data);
}

// Drafts a goods receipt of what a supplier delivered against released allocations across open purchases
export function createDirectReceipt(data: CreateDirectReceiptPayload): Promise<CreateResponse<CreatedDirectReceipt>> {
  return axios.post<CreateResponse<CreatedDirectReceipt>>(`${BASE}/direct-receipts`, data).then((r) => r.data);
}

// Drafts a supplier invoice of the supplier's posted receipts on POs invoiced on their own
export function createPurchaseSupplierInvoice(
  data: CreatePurchaseSupplierInvoicePayload,
): Promise<CreateResponse<CreatedPurchaseSupplierInvoice>> {
  return axios
    .post<CreateResponse<CreatedPurchaseSupplierInvoice>>(`${BASE}/supplier-invoices`, data)
    .then((r) => r.data);
}

// Fetches the supplier's allocations and order lines still open to a Receive with Invoice, a draft's own lines counting as open at one of the legal entity's sites
export function getReceiveWithInvoiceOpenLines({
  supplierId,
  siteId,
  excludeInvoiceId,
}: ReceiveWithInvoiceOpenLinesParams): Promise<ReceiveWithInvoiceOpenLine[]> {
  return axios
    .get<ReceiveWithInvoiceOpenLine[]>(`${BASE}/receive-with-invoices/open-lines/sites/${siteId}`, {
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

// Sets one of the legal entity's sites' purchasing rules
export function updatePurchaseSettings({ siteId, ...data }: UpdatePurchaseSettingsPayload): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/settings/${siteId}`, data).then((r) => r.data);
}

// Fetches every site of the legal entity with its purchasing rules
export function getPurchaseSettings(): Promise<PurchaseSettingsRow[]> {
  return axios.get<PurchaseSettingsRow[]>(`${BASE}/settings`).then((r) => r.data);
}
