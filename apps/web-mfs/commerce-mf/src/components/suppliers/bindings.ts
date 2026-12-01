import type { SupplierQuotationDetail } from '@/schemas/supplier-quotations';
import type {
  QuotationPath,
  QuotationRef,
  SupplierItemPricesPermissions,
  SupplierSiteItemPagePermissions,
  UseAddPrice,
  UseAddQuotationItem,
  UseCreateQuotation,
  UseDeletePrice,
  UseDeleteQuotation,
  UsePostQuotation,
  UsePriceHistoryQuery,
  UsePricesTable,
  UseQuotation,
  UseQuotationCounts,
  UseQuotationsTable,
  UseRemoveQuotationItem,
  UseRemoveQuotationPosting,
  UseSiteItem,
  UseSiteItemCounts,
  UseSupplierCurrencies,
  UseUpdatePrice,
  UseUpdateQuotation,
  UseUpdateQuotationItem,
  UseUpdateSiteItem,
} from './types';

// A supplier item's prices table and price history: in a purchasing organization its own prices and its sites'
// overrides, in a site workspace the prices in force at the session site (read-only)
export interface SupplierItemPricesBinding {
  permissions: SupplierItemPricesPermissions;
  tableKey: (supplierId: string, itemId: string) => readonly unknown[];
  tableSlug: (supplierId: string, itemId: string) => string;
  usePricesTable: UsePricesTable;
  usePriceHistoryQuery: UsePriceHistoryQuery;
  priceHistoryKey: (supplierId: string, itemId: string) => readonly unknown[];
  priceHistorySlug: (supplierId: string, itemId: string) => string;
  // Absent where the workspace only reads prices
  useAddPrice?: UseAddPrice;
  useUpdatePrice?: UseUpdatePrice;
  useDeletePrice?: UseDeletePrice;
  // Rows carry a site (a purchasing organization's prices span its sites)
  spansSites?: boolean;
}

// A site workspace's supplier site item page: the site's terms for the item and the prices in force there
export interface SupplierSiteItemPageBinding {
  permissions: SupplierSiteItemPagePermissions;
  useItemId: () => string;
  useSiteItem: UseSiteItem;
  // How many rows each list tab of the site item page holds
  useSiteItemCounts: UseSiteItemCounts;
  useUpdateSiteItem: UseUpdateSiteItem;
  prices: SupplierItemPricesBinding;
}

// A supplier's quotations — the list and a quotation's page. `authoring` records, edits and posts them; only the
// purchasing organization authors, a site reads those posted to it.
export interface SupplierQuotationsBinding {
  // view: a supplier's quotations; mrpView: the MRP column on a quotation's lines
  permissions: { view: string; mrpView: string };
  useTable: UseQuotationsTable;
  tableKey: (supplierId: string) => readonly unknown[];
  tableSlug: (supplierId: string) => string;
  // A quotation's page, relative to the list's URL path
  useQuotationPath: () => QuotationPath;
  emptyState: { title: string; description: string };
  useQuotationRef: () => QuotationRef;
  useQuotation: UseQuotation;
  // How many rows each list tab of a quotation's page holds
  useQuotationCounts: UseQuotationCounts;
  quotationKey: (supplierId: string, quotationId: string) => readonly unknown[];
  useSupplierName: (supplierId: string) => string;
  authoring?: SupplierQuotationAuthoring;
}

// Recording a supplier's quotations, editing them and their lines, posting them and deleting them. A quotation the
// workspace does not write (`canWrite`) stays read-only; a posting it does not remove (`canRemove`) stays put.
export interface SupplierQuotationAuthoring {
  permissions: { add: string; edit: string; delete: string; post: string; mrpEdit: string };
  useCurrencies: UseSupplierCurrencies;
  useCreate: UseCreateQuotation;
  useUpdate: UseUpdateQuotation;
  useDelete: UseDeleteQuotation;
  useAddItem: UseAddQuotationItem;
  useUpdateItem: UseUpdateQuotationItem;
  useRemoveItem: UseRemoveQuotationItem;
  usePost: UsePostQuotation;
  useRemovePosting: UseRemoveQuotationPosting;
}

// What an authoring piece on a quotation's page works on
export interface QuotationSlotProps {
  binding: SupplierQuotationsBinding;
  authoring: SupplierQuotationAuthoring;
  supplierId: string;
  quotation: SupplierQuotationDetail;
}
