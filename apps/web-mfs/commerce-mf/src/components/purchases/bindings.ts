import type { SupplierBillingPath } from '@/components/supplier-billing/types';
import type {
  PurchasePermissions,
  PurchaseSupplierFilter,
  PurchaseSupplierSelector,
  ReceivingPermissions,
  UseAddPurchaseAllocation,
  UseAddPurchaseAllocationsFromPreferred,
  UseAddPurchaseAllocationsFromQuotation,
  UseAddPurchaseItem,
  UseBulkAddPurchaseItems,
  UseBulkRemovePurchaseItems,
  UseCancelPurchase,
  UseChangePurchaseMinQuotations,
  UseChangePurchaseNotes,
  UseClosePurchase,
  UseCreateDirectReceipt,
  UseCreatePurchase,
  UseCreatePurchaseSupplierBilling,
  UseCreateReceiveWithInvoice,
  UseDeletePurchase,
  UseDirectReceiptOpenLines,
  UseDisablePurchaseQuotations,
  UseEnablePurchaseQuotations,
  UseOrderListedPurchaseItems,
  UsePurchase,
  UsePurchaseActions,
  UsePurchaseCounts,
  UsePurchaseDocuments,
  UsePurchaseItem,
  UsePurchaseItemAllocationsTable,
  UsePurchaseItemCandidatesTable,
  UsePurchaseItemComparison,
  UsePurchaseItemCounts,
  UsePurchaseItemDocumentsTable,
  UsePurchaseItemFacets,
  UsePurchaseItemListTable,
  UsePurchaseItemProgress,
  UsePurchaseItemQuotesTable,
  UsePurchaseItemSiteStock,
  UsePurchaseItemsTable,
  UsePurchaseProgress,
  UsePurchaseQuotationsTable,
  UsePurchaseReleasePreview,
  UsePurchaseSuppliers,
  UsePurchasesTable,
  UseReceiveWithInvoice,
  UseReceiveWithInvoiceAction,
  UseReceiveWithInvoiceOpenLines,
  UseReleaseListedPurchaseItems,
  UseReleasePurchaseItems,
  UseRemovePurchaseAllocation,
  UseRemovePurchaseItem,
  UseRequestPurchaseQuotation,
  UseSetItemSitePurchasingGroup,
  UseSetPurchaseItemsDefaultOrderDate,
  UseUnreleasePurchaseItems,
  UseUpdatePurchaseAllocation,
  UseUpdatePurchaseItem,
  UseUpdateReceiveWithInvoice,
} from './types';

// How a purchase's quotations are reached: the purchasing organization prices and posts them in its Quotations feature
export interface PurchaseQuotationsBinding {
  draftLabel: string;
}

// A supplier invoice entered once with the goods it brings: its open allocations and order lines, and the draft until it
// is posted
export interface ReceiveWithInvoicesBinding {
  useOpenLines: UseReceiveWithInvoiceOpenLines;
  useReceiveWithInvoice: UseReceiveWithInvoice;
  useCreate: UseCreateReceiveWithInvoice;
  useUpdate: UseUpdateReceiveWithInvoice;
  usePost: UseReceiveWithInvoiceAction;
  useDiscard: UseReceiveWithInvoiceAction;
}

// What a supplier delivered against released allocations of purchases it is received directly for: its open lines and
// the draft goods receipt it makes
export interface DirectReceiptsBinding {
  useOpenLines: UseDirectReceiptOpenLines;
  useCreate: UseCreateDirectReceipt;
}

// The Purchase Items page across Open purchases: its saved-state slug, matching the gateway's, its query key, and the
// release and order actions it runs on picked rows
export interface PurchaseItemListBinding {
  tableSlug: string;
  tableKey: readonly unknown[];
  useTable: UsePurchaseItemListTable;
  useRelease: UseReleaseListedPurchaseItems;
  useOrder: UseOrderListedPurchaseItems;
  // A purchasing organization sets the purchasing group that buys an item at each of its sites
  purchasingGroup?: { permission: string; useSet: UseSetItemSitePurchasingGroup };
}

export type PurchaseDetailTable = 'items' | 'comparison' | 'quotations';
export type PurchaseItemTable = 'allocations' | 'quotes' | 'documents';

export interface PurchasesBinding {
  permissions: PurchasePermissions;
  // A purchasing organization buys for several sites: each item names its site
  spansSites: boolean;
  SupplierSelector: PurchaseSupplierSelector;
  SupplierFilter: PurchaseSupplierFilter;
  quotations: PurchaseQuotationsBinding;
  // Where an invoice opens, from the workspace root: under its supplier at a site, in Supplier Billing at the LE
  invoicePath: SupplierBillingPath;
  mrpEditPermission: string;

  tableKey: readonly unknown[];
  tableSlug: string;
  // The saved-state slug of one purchase's table, matching the gateway's: items, comparison or quotations
  purchaseTableSlug: (id: string, table: PurchaseDetailTable) => string;
  // The query keys of one purchase's tables, refreshed when their saved state changes
  purchaseTableKeys: Record<PurchaseDetailTable, (id: string) => readonly unknown[]>;
  // The saved-state slug of one purchase item's table, matching the gateway's: allocations, quotes or documents
  purchaseItemTableSlug: (id: string, itemId: string, table: PurchaseItemTable) => string;
  // The query keys of one purchase item's tables, refreshed when their saved state changes
  purchaseItemTableKeys: Record<PurchaseItemTable, (id: string, itemId: string) => readonly unknown[]>;
  // The Add Items table: its saved-state slug, matching the gateway's, and one purchase's query key
  itemCandidatesTableSlug: string;
  itemCandidatesTableKey: (id: string) => readonly unknown[];

  useTable: UsePurchasesTable;
  usePurchase: UsePurchase;
  usePurchaseCounts: UsePurchaseCounts;
  usePurchaseProgress: UsePurchaseProgress;
  usePurchaseActions: UsePurchaseActions;
  usePurchaseItemsTable: UsePurchaseItemsTable;
  usePurchaseItemCandidatesTable: UsePurchaseItemCandidatesTable;
  usePurchaseItemFacets: UsePurchaseItemFacets;
  usePurchaseItem: UsePurchaseItem;
  usePurchaseItemCounts: UsePurchaseItemCounts;
  usePurchaseItemProgress: UsePurchaseItemProgress;
  usePurchaseItemSiteStock: UsePurchaseItemSiteStock;
  usePurchaseItemAllocationsTable: UsePurchaseItemAllocationsTable;
  usePurchaseItemQuotesTable: UsePurchaseItemQuotesTable;
  usePurchaseItemDocumentsTable: UsePurchaseItemDocumentsTable;
  usePurchaseItemComparison: UsePurchaseItemComparison;
  usePurchaseQuotationsTable: UsePurchaseQuotationsTable;
  usePurchaseSuppliers: UsePurchaseSuppliers;
  usePurchaseReleasePreview: UsePurchaseReleasePreview;
  usePurchaseDocuments: UsePurchaseDocuments;

  useCreate: UseCreatePurchase;
  useChangeNotes: UseChangePurchaseNotes;
  useEnableQuotations: UseEnablePurchaseQuotations;
  useDisableQuotations: UseDisablePurchaseQuotations;
  useChangeMinQuotations: UseChangePurchaseMinQuotations;
  useClose: UseClosePurchase;
  useCancel: UseCancelPurchase;
  useDelete: UseDeletePurchase;

  useAddItem: UseAddPurchaseItem;
  useBulkAddItems: UseBulkAddPurchaseItems;
  useUpdateItem: UseUpdatePurchaseItem;
  useRemoveItem: UseRemovePurchaseItem;
  useBulkRemoveItems: UseBulkRemovePurchaseItems;
  useSetItemsDefaultOrderDate: UseSetPurchaseItemsDefaultOrderDate;

  useRequestQuotation: UseRequestPurchaseQuotation;

  useAddAllocation: UseAddPurchaseAllocation;
  useAddAllocationsFromPreferred: UseAddPurchaseAllocationsFromPreferred;
  useAddAllocationsFromQuotation: UseAddPurchaseAllocationsFromQuotation;
  useUpdateAllocation: UseUpdatePurchaseAllocation;
  useRemoveAllocation: UseRemovePurchaseAllocation;
  useReleaseItems: UseReleasePurchaseItems;
  useUnreleaseItems: UseUnreleasePurchaseItems;

  itemList: PurchaseItemListBinding;
}

// What a site receives against released purchase items: goods received directly, goods that come with their invoice,
// and a supplier invoice for what was received
export interface ReceivingBinding {
  permissions: ReceivingPermissions;
  spansSites: boolean;
  SupplierSelector: PurchaseSupplierSelector;
  SupplierFilter: PurchaseSupplierFilter;
  invoicePath: SupplierBillingPath;
  mrpEditPermission: string;
  useCreateSupplierBilling: UseCreatePurchaseSupplierBilling;
  receiveWithInvoices: ReceiveWithInvoicesBinding;
  directReceipts: DirectReceiptsBinding;
}
