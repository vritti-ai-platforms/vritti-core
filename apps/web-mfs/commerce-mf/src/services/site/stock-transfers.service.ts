import axios from '@vritti/quantum-ui/axios';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type {
  AddStockTransferItemPayload,
  CancelStockTransferItemPayload,
  CancelStockTransferPayload,
  ChangeStockTransferNotesPayload,
  CreatedStockTransfer,
  CreatedStockTransferIssue,
  CreatedStockTransferItem,
  CreatedStockTransferReceipt,
  CreateStockTransferPayload,
  IssueStockTransferPayload,
  ReceiveStockTransferPayload,
  ReverseStockTransferIssuePayload,
  StockTransferActions,
  StockTransferCounts,
  StockTransferDetail,
  StockTransferIssueDetail,
  StockTransferIssuePlan,
  StockTransferIssuesTableResponse,
  StockTransferItemRef,
  StockTransferItemsTableResponse,
  StockTransferReceiptPlanLine,
  StockTransferReceiptsTableResponse,
  StockTransfersTableResponse,
  StockTransferView,
  UpdateStockTransferItemPayload,
  WriteOffStockTransferPayload,
} from '@/schemas/stock-transfers';

const BASE = 'commerce-api/site/stock-transfers';

// Creates a draft transfer the site asks an internal supplier's site for, bought through a purchasing org serving it
export function createStockTransfer(data: CreateStockTransferPayload): Promise<CreateResponse<CreatedStockTransfer>> {
  return axios.post<CreateResponse<CreatedStockTransfer>>(BASE, data).then((r) => r.data);
}

// Changes the notes on a transfer the site receives
export function changeStockTransferNotes({ id, notes }: ChangeStockTransferNotesPayload): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${id}/notes`, { notes }).then((r) => r.data);
}

// Adds an item to a draft transfer
export function addStockTransferItem({
  id,
  ...data
}: AddStockTransferItemPayload): Promise<CreateResponse<CreatedStockTransferItem>> {
  return axios.post<CreateResponse<CreatedStockTransferItem>>(`${BASE}/${id}/items`, data).then((r) => r.data);
}

// Changes a draft transfer item's unit, quantity or needed-by date
export function updateStockTransferItem({
  id,
  itemId,
  ...data
}: UpdateStockTransferItemPayload): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${id}/items/${itemId}`, data).then((r) => r.data);
}

// Removes an item from a draft transfer
export function removeStockTransferItem({ id, itemId }: StockTransferItemRef): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/${id}/items/${itemId}`).then((r) => r.data);
}

// Cancels what of a requested item is not issued yet, saving why
export function cancelStockTransferItem({
  id,
  itemId,
  reason,
}: CancelStockTransferItemPayload): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`${BASE}/${id}/items/${itemId}/cancel`, { reason }).then((r) => r.data);
}

// Sends a draft transfer to the supplying site
export function requestStockTransfer(id: string): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`${BASE}/${id}/request`).then((r) => r.data);
}

// Cancels a transfer, saving why
export function cancelStockTransfer({ id, reason }: CancelStockTransferPayload): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`${BASE}/${id}/cancel`, { reason }).then((r) => r.data);
}

// Deletes a draft transfer
export function deleteStockTransfer(id: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/${id}`).then((r) => r.data);
}

// Fetches one page of the transfers coming into the site or going out of it
export function getStockTransfersTable(view: StockTransferView): Promise<StockTransfersTableResponse> {
  return axios.get<StockTransfersTableResponse>(`${BASE}/table`, { params: { view } }).then((r) => r.data);
}

// Fetches a transfer with both sites and their tax registration numbers
export function getStockTransfer(id: string): Promise<StockTransferDetail> {
  return axios.get<StockTransferDetail>(`${BASE}/${id}`).then((r) => r.data);
}

// Fetches what the site can do with a transfer now and why the rest is blocked
export function getStockTransferActions(id: string): Promise<StockTransferActions> {
  return axios.get<StockTransferActions>(`${BASE}/${id}/actions`).then((r) => r.data);
}

// Fetches one page of a transfer's items with how much of each is issued, in transit, received and left
export function getStockTransferItemsTable(id: string): Promise<StockTransferItemsTableResponse> {
  return axios.get<StockTransferItemsTableResponse>(`${BASE}/${id}/items/table`).then((r) => r.data);
}

// Fetches one page of the issues made against a transfer
export function getStockTransferIssuesTable(id: string): Promise<StockTransferIssuesTableResponse> {
  return axios.get<StockTransferIssuesTableResponse>(`${BASE}/${id}/issues/table`).then((r) => r.data);
}

// Fetches one page of the receipts posted against a transfer
export function getStockTransferReceiptsTable(id: string): Promise<StockTransferReceiptsTableResponse> {
  return axios.get<StockTransferReceiptsTableResponse>(`${BASE}/${id}/receipts/table`).then((r) => r.data);
}

// Fetches the supplying site's proposed batches for each open item, oldest expiry first, and the document it makes
export function getStockTransferIssuePlan(id: string): Promise<StockTransferIssuePlan> {
  return axios.get<StockTransferIssuePlan>(`${BASE}/${id}/issue-plan`).then((r) => r.data);
}

// Issues stock against a transfer; the toast is the dialog's own, as it offers the document the issue made
export function issueStockTransfer({
  id,
  ...data
}: IssueStockTransferPayload): Promise<CreateResponse<CreatedStockTransferIssue>> {
  return axios
    .post<CreateResponse<CreatedStockTransferIssue>>(`${BASE}/${id}/issues`, data, { showSuccessToast: false })
    .then((r) => r.data);
}

// Fetches one issue with its batches and transport document
export function getStockTransferIssue(issueId: string): Promise<StockTransferIssueDetail> {
  return axios.get<StockTransferIssueDetail>(`${BASE}/issues/${issueId}`).then((r) => r.data);
}

// Downloads an issue's delivery note as a PDF
export function downloadStockTransferDeliveryNotePdf(issueId: string): Promise<Blob> {
  return axios.get<Blob>(`${BASE}/issues/${issueId}/delivery-note.pdf`, { responseType: 'blob' }).then((r) => r.data);
}

// Fetches what is in transit to the site against a transfer, line by issued batch
export function getStockTransferReceiptPlan(id: string): Promise<StockTransferReceiptPlanLine[]> {
  return axios.get<StockTransferReceiptPlanLine[]>(`${BASE}/${id}/receipt-plan`).then((r) => r.data);
}

// Receives stock in transit into the site's locations
export function receiveStockTransfer({
  id,
  ...data
}: ReceiveStockTransferPayload): Promise<CreateResponse<CreatedStockTransferReceipt>> {
  return axios.post<CreateResponse<CreatedStockTransferReceipt>>(`${BASE}/${id}/receipts`, data).then((r) => r.data);
}

// Takes back an issue nothing of which has arrived; its tax invoice is credited
export function reverseStockTransferIssue({
  id,
  issueId,
  ...data
}: ReverseStockTransferIssuePayload): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`${BASE}/${id}/issues/${issueId}/reverse`, data).then((r) => r.data);
}

// Writes off stock in transit that will not arrive, saving why
export function writeOffStockTransfer({
  id,
  ...data
}: WriteOffStockTransferPayload): Promise<CreateResponse<CreatedStockTransferReceipt>> {
  return axios.post<CreateResponse<CreatedStockTransferReceipt>>(`${BASE}/${id}/write-offs`, data).then((r) => r.data);
}

// Fetches how many items, issues and receipts the transfer has
export function getStockTransferCounts(id: string): Promise<StockTransferCounts> {
  return axios.get<StockTransferCounts>(`${BASE}/${id}/counts`).then((r) => r.data);
}
