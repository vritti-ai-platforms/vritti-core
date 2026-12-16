import { SITE_STOCK_TRANSFERS } from '@vritti/commerce-permissions/stock-transfers';
import type { StockTransferTablesBinding } from '@/components/stock-transfers/bindings';
import {
  STOCK_TRANSFER_ISSUES_TABLE_KEY,
  STOCK_TRANSFER_ITEMS_TABLE_KEY,
  STOCK_TRANSFER_RECEIPTS_TABLE_KEY,
  useStockTransferIssuesTable,
  useStockTransferItemsTable,
  useStockTransferReceiptsTable,
} from '@/hooks/site/stock-transfers';

// A site reads the transfers it raised or supplies
export const binding: StockTransferTablesBinding = {
  viewPermission: SITE_STOCK_TRANSFERS.view,
  tableSlug: (table) => `commerce-site-stock-transfer-${table}`,
  tableKeys: {
    items: STOCK_TRANSFER_ITEMS_TABLE_KEY,
    issues: STOCK_TRANSFER_ISSUES_TABLE_KEY,
    receipts: STOCK_TRANSFER_RECEIPTS_TABLE_KEY,
  },
  useItemsTable: useStockTransferItemsTable,
  useIssuesTable: useStockTransferIssuesTable,
  useReceiptsTable: useStockTransferReceiptsTable,
};
