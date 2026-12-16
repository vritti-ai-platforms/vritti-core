import { PO_STOCK_TRANSFERS } from '@vritti/commerce-permissions/stock-transfers';
import type { StockTransferTablesBinding } from '@/components/stock-transfers/bindings';
import {
  PO_STOCK_TRANSFER_ISSUES_TABLE_KEY,
  PO_STOCK_TRANSFER_ITEMS_TABLE_KEY,
  PO_STOCK_TRANSFER_RECEIPTS_TABLE_KEY,
  useStockTransferIssuesTable,
  useStockTransferItemsTable,
  useStockTransferReceiptsTable,
} from '@/hooks/purchasing-org/stock-transfers';

// The purchasing organization reads the transfers its releases raised
export const binding: StockTransferTablesBinding = {
  viewPermission: PO_STOCK_TRANSFERS.view,
  tableSlug: (table) => `commerce-po-stock-transfer-${table}`,
  tableKeys: {
    items: PO_STOCK_TRANSFER_ITEMS_TABLE_KEY,
    issues: PO_STOCK_TRANSFER_ISSUES_TABLE_KEY,
    receipts: PO_STOCK_TRANSFER_RECEIPTS_TABLE_KEY,
  },
  useItemsTable: useStockTransferItemsTable,
  useIssuesTable: useStockTransferIssuesTable,
  useReceiptsTable: useStockTransferReceiptsTable,
};
