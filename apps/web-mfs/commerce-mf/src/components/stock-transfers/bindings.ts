import type { QueryKey, UseMutationOptions, UseMutationResult } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import type {
  CancelStockTransferPayload,
  StockTransferIssuesTableResponse,
  StockTransferItemsTableResponse,
  StockTransferReceiptsTableResponse,
} from '@/schemas/stock-transfers';

type TableQuery<T> = (id: string) => { data: T | undefined; isLoading: boolean; isFetching: boolean };

export type StockTransferTable = 'items' | 'issues' | 'receipts';

// How a workspace reads one transfer's tables: the site that raised or supplies it, or the purchasing organization whose
// release raised it
export interface StockTransferTablesBinding {
  viewPermission: string;
  tableSlug: (table: StockTransferTable) => string;
  tableKeys: Record<StockTransferTable, (id: string) => QueryKey>;
  useItemsTable: TableQuery<StockTransferItemsTableResponse>;
  useIssuesTable: TableQuery<StockTransferIssuesTableResponse>;
  useReceiptsTable: TableQuery<StockTransferReceiptsTableResponse>;
}

// Cancelling a transfer with a reason, in the workspace that may
export type UseCancelStockTransfer = (
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, CancelStockTransferPayload>, 'mutationFn'>,
) => UseMutationResult<SuccessResponse, AxiosError, CancelStockTransferPayload>;
