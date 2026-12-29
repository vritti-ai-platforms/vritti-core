import type { SupplierBillingPath } from '@/components/supplier-billing/types';
import type {
  PurchaseItemPermissions,
  PurchaseProcessingPermissions,
  PurchaseRequestPermissions,
  PurchaseSourcingSupplierSelector,
  PurchaseSupplierFilter,
  PurchaseSupplierSelector,
  ReceivingPermissions,
  UseAddPurchaseAllocation,
  UseAddPurchaseAllocationsFromPreferred,
  UseAddPurchaseAllocationsFromQuotation,
  UseAddPurchaseItem,
  UseApprovePurchase,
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
  UsePurchaseAllocationReleasePreview,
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
  UsePurchaseItemOrderMultiples,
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
  UseRejectPurchase,
  UseReleaseListedPurchaseItems,
  UseReleasePurchaseAllocations,
  UseReleasePurchaseItems,
  UseRemovePurchaseAllocation,
  UseRemovePurchaseItem,
  UseRequestPurchaseQuotation,
  UseSetItemSitePurchasingGroup,
  UseSetPurchaseItemsDefaultOrderDate,
  UseSetPurchaseItemsNeededBy,
  UseSubmitPurchase,
  UseUnreleasePurchaseAllocations,
  UseUnreleasePurchaseItems,
  UseUpdatePurchaseAllocation,
  UseUpdatePurchaseItem,
  UseUpdateReceiveWithInvoice,
  UseWithdrawPurchase,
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

export type PurchaseDetailTable = 'items' | 'comparison' | 'quotations' | 'activity';
export type PurchaseItemTable = 'allocations' | 'quotes' | 'documents';

// The Add Items page: the items the purchase's site carries that it does not hold yet, with their saved-state slug,
// matching the gateway's, and one purchase's query key
export interface PurchaseAddItemsBinding {
  tableSlug: string;
  tableKey: (id: string) => readonly unknown[];
  useTable: UsePurchaseItemCandidatesTable;
}

// What the workspace that buys a purchase does with it: its own list and purchases, sourcing items through allocations
// and quotations, releasing them for ordering, order dates, closing and deleting purchases, and the reads behind them
// only it has
export interface PurchaseProcessingBinding {
  permissions: PurchaseProcessingPermissions;
  SupplierSelector: PurchaseSourcingSupplierSelector;
  quotations: PurchaseQuotationsBinding;
  mrpEditPermission: string;

  // The query keys of one purchase's quotation tables, refreshed when their saved state changes
  purchaseTableKeys: Record<'comparison' | 'quotations', (id: string) => readonly unknown[]>;
  // The query key of one purchase item's quotes, refreshed when its saved state changes
  purchaseItemTableKeys: Record<'quotes', (id: string, itemId: string) => readonly unknown[]>;

  useTable: UsePurchasesTable;
  usePurchaseItemOrderMultiples: UsePurchaseItemOrderMultiples;
  usePurchaseItemQuotesTable: UsePurchaseItemQuotesTable;
  usePurchaseItemComparison: UsePurchaseItemComparison;
  usePurchaseQuotationsTable: UsePurchaseQuotationsTable;
  usePurchaseReleasePreview: UsePurchaseReleasePreview;
  usePurchaseAllocationReleasePreview: UsePurchaseAllocationReleasePreview;

  useCreate: UseCreatePurchase;
  useEnableQuotations: UseEnablePurchaseQuotations;
  useDisableQuotations: UseDisablePurchaseQuotations;
  useChangeMinQuotations: UseChangePurchaseMinQuotations;
  useClose: UseClosePurchase;
  useDelete: UseDeletePurchase;

  useSetItemsDefaultOrderDate: UseSetPurchaseItemsDefaultOrderDate;
  useRequestQuotation: UseRequestPurchaseQuotation;
  useAddAllocation: UseAddPurchaseAllocation;
  useAddAllocationsFromPreferred: UseAddPurchaseAllocationsFromPreferred;
  useAddAllocationsFromQuotation: UseAddPurchaseAllocationsFromQuotation;
  useUpdateAllocation: UseUpdatePurchaseAllocation;
  useRemoveAllocation: UseRemovePurchaseAllocation;
  useReleaseItems: UseReleasePurchaseItems;
  useUnreleaseItems: UseUnreleasePurchaseItems;
  useApprove: UseApprovePurchase;
  useReject: UseRejectPurchase;
  useReleaseAllocations: UseReleasePurchaseAllocations;
  useUnreleaseAllocations: UseUnreleasePurchaseAllocations;

  itemList: PurchaseItemListBinding;
}

// What a workspace does with a purchase it raised before it is approved: send it for approval, or take a submitted one
// back to a draft
export interface PurchaseSubmittingBinding {
  useSubmit: UseSubmitPurchase;
  useWithdraw: UseWithdrawPurchase;
}

// A purchase as every workspace that raises one sees it: what it needs and how far it has got — each item, supplier and
// document — its items added, changed and removed while nothing of them is bought, its notes and cancelling it; the
// workspace that buys it adds `processing`
export interface PurchasesBinding {
  permissions: PurchaseRequestPermissions;
  itemPermissions: PurchaseItemPermissions;
  // A purchasing organization buys for several sites: each item names its site; a site's items are for itself
  spansSites: boolean;
  SupplierFilter: PurchaseSupplierFilter;
  // Where an invoice opens, from the workspace root: under its supplier at a site, in Supplier Billing at the LE
  invoicePath: SupplierBillingPath;

  tableKey: readonly unknown[];
  tableSlug: string;
  // One purchase's API path in this workspace, under which its activity feed is read
  purchasePath: (id: string) => string;
  // The saved-state slug of one purchase's table or its activity feed, matching the gateway's
  purchaseTableSlug: (id: string, table: PurchaseDetailTable) => string;
  // The query keys of one purchase's items and activity feed, refreshed when their saved state changes
  purchaseTableKeys: Record<'items' | 'activity', (id: string) => readonly unknown[]>;
  // The saved-state slug of one purchase item's table, matching the gateway's: allocations, quotes or documents
  purchaseItemTableSlug: (id: string, itemId: string, table: PurchaseItemTable) => string;
  // The query keys of one purchase item's allocations and documents, refreshed when their saved state changes
  purchaseItemTableKeys: Record<'allocations' | 'documents', (id: string, itemId: string) => readonly unknown[]>;

  usePurchase: UsePurchase;
  usePurchaseCounts: UsePurchaseCounts;
  usePurchaseProgress: UsePurchaseProgress;
  usePurchaseActions: UsePurchaseActions;
  usePurchaseItemsTable: UsePurchaseItemsTable;
  usePurchaseItem: UsePurchaseItem;
  usePurchaseItemAllocationsTable: UsePurchaseItemAllocationsTable;
  usePurchaseItemDocumentsTable: UsePurchaseItemDocumentsTable;
  usePurchaseItemFacets: UsePurchaseItemFacets;
  usePurchaseItemCounts: UsePurchaseItemCounts;
  usePurchaseItemProgress: UsePurchaseItemProgress;
  usePurchaseItemSiteStock: UsePurchaseItemSiteStock;
  usePurchaseSuppliers: UsePurchaseSuppliers;
  usePurchaseDocuments: UsePurchaseDocuments;

  useChangeNotes: UseChangePurchaseNotes;
  useCancel: UseCancelPurchase;
  useAddItem: UseAddPurchaseItem;
  useBulkAddItems: UseBulkAddPurchaseItems;
  useUpdateItem: UseUpdatePurchaseItem;
  useRemoveItem: UseRemovePurchaseItem;
  useBulkRemoveItems: UseBulkRemovePurchaseItems;
  useSetItemsNeededBy: UseSetPurchaseItemsNeededBy;

  addItems: PurchaseAddItemsBinding;
  // Each workspace submits the purchases it raises for approval; the purchasing organization approves them in
  // `processing`
  submitting: PurchaseSubmittingBinding;
  processing?: PurchaseProcessingBinding;
}

// The binding of the workspace that buys its purchases
export type ProcessingPurchasesBinding = PurchasesBinding & { processing: PurchaseProcessingBinding };

// Whether the workspace buys its purchases, not only raises them
export function isProcessing(binding: PurchasesBinding): binding is ProcessingPurchasesBinding {
  return binding.processing !== undefined;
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
