import type { StockTransferView } from '@/schemas/stock-transfers';

export const STOCK_TRANSFERS_KEY = ['commerce', 'stock-transfers'] as const;
export const STOCK_TRANSFERS_TABLE_KEY = [...STOCK_TRANSFERS_KEY, 'table'] as const;
export const STOCK_TRANSFERS_VIEW_TABLE_KEY = (view: StockTransferView) =>
  [...STOCK_TRANSFERS_TABLE_KEY, view] as const;
export const STOCK_TRANSFER_ISSUES_KEY = [...STOCK_TRANSFERS_KEY, 'issues'] as const;
export const STOCK_TRANSFER_ISSUE_KEY = (issueId: string) => [...STOCK_TRANSFER_ISSUES_KEY, issueId] as const;
export const STOCK_TRANSFER_KEY = (id: string) => [...STOCK_TRANSFERS_KEY, id] as const;
export const STOCK_TRANSFER_ACTIONS_KEY = (id: string) => [...STOCK_TRANSFER_KEY(id), 'actions'] as const;
export const STOCK_TRANSFER_ITEMS_TABLE_KEY = (id: string) => [...STOCK_TRANSFER_KEY(id), 'items', 'table'] as const;
export const STOCK_TRANSFER_ISSUES_TABLE_KEY = (id: string) => [...STOCK_TRANSFER_KEY(id), 'issues', 'table'] as const;
export const STOCK_TRANSFER_RECEIPTS_TABLE_KEY = (id: string) =>
  [...STOCK_TRANSFER_KEY(id), 'receipts', 'table'] as const;
export const STOCK_TRANSFER_ISSUE_PLAN_KEY = (id: string) => [...STOCK_TRANSFER_KEY(id), 'issue-plan'] as const;
export const STOCK_TRANSFER_RECEIPT_PLAN_KEY = (id: string) => [...STOCK_TRANSFER_KEY(id), 'receipt-plan'] as const;
export const STOCK_TRANSFER_COUNTS_KEY = (id: string) => [...STOCK_TRANSFER_KEY(id), 'counts'] as const;
