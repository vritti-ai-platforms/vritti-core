import { SITE_PURCHASES } from '@vritti/commerce-permissions/purchases';
import { buildSlug } from '@vritti/quantum-ui/slug';
import type { PurchasesBinding } from '@/components/purchases/bindings';
import {
  PURCHASE_ACTIVITIES_KEY,
  PURCHASE_ITEM_ALLOCATIONS_TABLE_KEY,
  PURCHASE_ITEM_CANDIDATES_TABLE_KEY,
  PURCHASE_ITEM_DOCUMENTS_TABLE_KEY,
  PURCHASE_ITEMS_TABLE_KEY,
  PURCHASES_TABLE_KEY,
  useAddPurchaseItem,
  useBulkAddPurchaseItems,
  useBulkRemovePurchaseItems,
  useCancelPurchase,
  useChangePurchaseNotes,
  usePurchase,
  usePurchaseActions,
  usePurchaseCounts,
  usePurchaseDocuments,
  usePurchaseItem,
  usePurchaseItemAllocationsTable,
  usePurchaseItemCandidatesTable,
  usePurchaseItemCounts,
  usePurchaseItemDocumentsTable,
  usePurchaseItemFacets,
  usePurchaseItemProgress,
  usePurchaseItemSiteStock,
  usePurchaseItemsTable,
  usePurchaseProgress,
  usePurchaseSuppliers,
  useRemovePurchaseItem,
  useSetPurchaseItemsNeededBy,
  useSubmitPurchase,
  useUpdatePurchaseItem,
  useWithdrawPurchase,
} from '@/hooks/site/purchases';
import { SupplierFilter } from '@/selectors/supplier';
import { purchasePath } from '@/services/site/purchases.service';
import { supplierPath } from '@/utils/featurePaths';

// The session site's purchases: those it raises for itself — items added, changed and removed until the purchasing
// organization starts buying them — and, read only, those the purchasing organization raised for it; it sees how far
// each has got but buys none of them
export const purchasesBinding: PurchasesBinding = {
  permissions: SITE_PURCHASES,
  itemPermissions: { add: SITE_PURCHASES.add, edit: SITE_PURCHASES.edit, remove: SITE_PURCHASES.delete },
  spansSites: false,
  SupplierFilter,
  // A site's invoices live under their supplier
  invoicePath: (paths, invoice) =>
    supplierPath(paths, invoice, `billing/${buildSlug(invoice.documentNumber, invoice.id)}`),

  tableKey: PURCHASES_TABLE_KEY,
  tableSlug: 'commerce-site-purchases',
  purchaseTableSlug: (id, table) => `commerce-site-purchase-${id}-${table}`,
  purchasePath,
  purchaseTableKeys: { items: PURCHASE_ITEMS_TABLE_KEY, activity: PURCHASE_ACTIVITIES_KEY },
  purchaseItemTableSlug: (id, itemId, table) => `commerce-site-purchase-${id}-item-${itemId}-${table}`,
  purchaseItemTableKeys: {
    allocations: PURCHASE_ITEM_ALLOCATIONS_TABLE_KEY,
    documents: PURCHASE_ITEM_DOCUMENTS_TABLE_KEY,
  },

  usePurchase,
  usePurchaseActions,
  usePurchaseCounts,
  usePurchaseProgress,
  usePurchaseItemsTable,
  usePurchaseItem,
  usePurchaseItemAllocationsTable,
  usePurchaseItemDocumentsTable,
  usePurchaseItemFacets,
  usePurchaseItemCounts,
  usePurchaseItemProgress,
  usePurchaseItemSiteStock,
  usePurchaseSuppliers,
  usePurchaseDocuments,

  useChangeNotes: useChangePurchaseNotes,
  useCancel: useCancelPurchase,
  useAddItem: useAddPurchaseItem,
  useBulkAddItems: useBulkAddPurchaseItems,
  useUpdateItem: useUpdatePurchaseItem,
  useRemoveItem: useRemovePurchaseItem,
  useBulkRemoveItems: useBulkRemovePurchaseItems,
  useSetItemsNeededBy: useSetPurchaseItemsNeededBy,

  submitting: {
    useSubmit: useSubmitPurchase,
    useWithdraw: useWithdrawPurchase,
  },

  // Only on a purchase the site raised; the gateway refuses the rest
  addItems: {
    tableSlug: 'commerce-site-purchase-add-items',
    tableKey: PURCHASE_ITEM_CANDIDATES_TABLE_KEY,
    useTable: usePurchaseItemCandidatesTable,
  },
};
