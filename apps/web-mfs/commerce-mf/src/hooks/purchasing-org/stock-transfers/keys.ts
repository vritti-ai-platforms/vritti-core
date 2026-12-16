export const PO_STOCK_TRANSFERS_KEY = ['commerce', 'po', 'stock-transfers'] as const;
export const PO_STOCK_TRANSFERS_TABLE_KEY = [...PO_STOCK_TRANSFERS_KEY, 'table'] as const;
export const PO_STOCK_TRANSFER_KEY = (id: string) => [...PO_STOCK_TRANSFERS_KEY, id] as const;
export const PO_STOCK_TRANSFER_ACTIONS_KEY = (id: string) => [...PO_STOCK_TRANSFER_KEY(id), 'actions'] as const;
export const PO_STOCK_TRANSFER_COUNTS_KEY = (id: string) => [...PO_STOCK_TRANSFER_KEY(id), 'counts'] as const;
export const PO_STOCK_TRANSFER_ITEMS_TABLE_KEY = (id: string) =>
  [...PO_STOCK_TRANSFER_KEY(id), 'items', 'table'] as const;
export const PO_STOCK_TRANSFER_ISSUES_TABLE_KEY = (id: string) =>
  [...PO_STOCK_TRANSFER_KEY(id), 'issues', 'table'] as const;
export const PO_STOCK_TRANSFER_RECEIPTS_TABLE_KEY = (id: string) =>
  [...PO_STOCK_TRANSFER_KEY(id), 'receipts', 'table'] as const;
