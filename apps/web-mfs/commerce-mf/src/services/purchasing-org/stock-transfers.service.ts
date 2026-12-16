import axios from '@vritti/quantum-ui/axios';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type {
  CancelStockTransferPayload,
  StockTransferActions,
  StockTransferCounts,
  StockTransferDetail,
  StockTransferIssuesTableResponse,
  StockTransferItemsTableResponse,
  StockTransferReceiptsTableResponse,
  StockTransfersTableResponse,
} from '@/schemas/stock-transfers';

const BASE = 'commerce-api/po/stock-transfers';

// Sends one of the purchasing organization's draft transfers to its supplying site
export function requestStockTransfer(id: string): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`${BASE}/${id}/request`).then((r) => r.data);
}

// Cancels one of the purchasing organization's transfers nothing of which is issued, saving why
export function cancelStockTransfer({ id, reason }: CancelStockTransferPayload): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`${BASE}/${id}/cancel`, { reason }).then((r) => r.data);
}

// Fetches one transfer with both sites, their tax registration numbers, the supplier and the purchasing organization
export function getStockTransfer(id: string): Promise<StockTransferDetail> {
  return axios.get<StockTransferDetail>(`${BASE}/${id}`).then((r) => r.data);
}

// Fetches one page of the purchasing organization's transfers in the caller's purchasing groups
export function getStockTransfersTable(): Promise<StockTransfersTableResponse> {
  return axios.get<StockTransfersTableResponse>(`${BASE}/table`).then((r) => r.data);
}

// Fetches one page of a transfer's items with how far each has got
export function getStockTransferItemsTable(id: string): Promise<StockTransferItemsTableResponse> {
  return axios.get<StockTransferItemsTableResponse>(`${BASE}/${id}/items/table`).then((r) => r.data);
}

// Fetches one page of a transfer's issues
export function getStockTransferIssuesTable(id: string): Promise<StockTransferIssuesTableResponse> {
  return axios.get<StockTransferIssuesTableResponse>(`${BASE}/${id}/issues/table`).then((r) => r.data);
}

// Fetches one page of a transfer's receipts and write-offs
export function getStockTransferReceiptsTable(id: string): Promise<StockTransferReceiptsTableResponse> {
  return axios.get<StockTransferReceiptsTableResponse>(`${BASE}/${id}/receipts/table`).then((r) => r.data);
}

// Fetches how many items, issues and receipts a transfer has, for its tabs
export function getStockTransferCounts(id: string): Promise<StockTransferCounts> {
  return axios.get<StockTransferCounts>(`${BASE}/${id}/counts`).then((r) => r.data);
}

// Fetches what the purchasing organization may do with a transfer now and why the rest is blocked
export function getStockTransferActions(id: string): Promise<StockTransferActions> {
  return axios.get<StockTransferActions>(`${BASE}/${id}/actions`).then((r) => r.data);
}
