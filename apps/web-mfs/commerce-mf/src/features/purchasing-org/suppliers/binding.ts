import { SITE_INVENTORY_ITEMS } from '@vritti/commerce-permissions/inventory-items';
import { PO_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { useSlugParams } from '@vritti/quantum-ui/hooks';
import { buildSlug } from '@vritti/quantum-ui/slug';
import type { SupplierItemPricesBinding, SupplierQuotationsBinding } from '@/components/suppliers/bindings';
import type { QuotationRef } from '@/components/suppliers/types';
import {
  PO_SUPPLIER_QUOTATION_KEY,
  PO_SUPPLIER_QUOTATIONS_TABLE_KEY,
  useAddSupplierQuotationItem,
  useCreateSupplierQuotation,
  useDeleteSupplierQuotation,
  usePostSupplierQuotation,
  useRemoveSupplierQuotationItem,
  useRemoveSupplierQuotationPosting,
  useSupplierQuotation,
  useSupplierQuotationCounts,
  useSupplierQuotationsTable,
  useUpdateSupplierQuotation,
  useUpdateSupplierQuotationItem,
} from '@/hooks/purchasing-org/supplier-quotations';
import {
  PO_SUPPLIER_ITEM_PRICE_HISTORY_KEY,
  PO_SUPPLIER_ITEM_PRICES_TABLE_KEY,
  useAddSupplierItemPrice,
  useDeleteSupplierItemPrice,
  useSupplierItemPriceHistoryQuery,
  useSupplierItemPricesTable,
  useSupplierPurchasingOrg,
  useUpdateSupplierItemPrice,
} from '@/hooks/purchasing-org/suppliers';
import type { SupplierQuotationData } from '@/schemas/supplier-quotations';

// The supplier route is `<supplier>/<tab>`, so a quotation's page is `../quotations/<number~id>` from a tab
function quotationPath(quotation: Pick<SupplierQuotationData, 'id' | 'quotationNumber'>): string {
  return `../quotations/${buildSlug(quotation.quotationNumber, quotation.id)}`;
}

// The quotation route is `<supplier>/quotations/<number~id>`
function useQuotationRef(): QuotationRef {
  return { supplierId: useSlugParams('supplierSlug').id, quotationId: useSlugParams('quotationSlug').id };
}

function useSupplierName(supplierId: string): string {
  return useSupplierPurchasingOrg(supplierId).data.partyName;
}

// The supplier's order currencies in the purchasing organization, which a quotation is priced in one of
function useSupplierCurrencies(supplierId: string) {
  const { currencyCode, currencyCodes } = useSupplierPurchasingOrg(supplierId).data;
  return { currencyCode, currencyCodes };
}

// The purchasing organization's prices for a supplier item and its sites' overrides
export const pricesBinding: SupplierItemPricesBinding = {
  permissions: { ...PO_SUPPLIERS.prices, mrp: SITE_INVENTORY_ITEMS.mrp },
  tableKey: PO_SUPPLIER_ITEM_PRICES_TABLE_KEY,
  tableSlug: (_supplierId, itemId) => `commerce-po-supplier-item-${itemId}-prices`,
  usePricesTable: useSupplierItemPricesTable,
  usePriceHistoryQuery: useSupplierItemPriceHistoryQuery,
  priceHistoryKey: PO_SUPPLIER_ITEM_PRICE_HISTORY_KEY,
  priceHistorySlug: (_supplierId, itemId) => `commerce-po-supplier-item-${itemId}-price-history`,
  useAddPrice: useAddSupplierItemPrice,
  useUpdatePrice: useUpdateSupplierItemPrice,
  useDeletePrice: useDeleteSupplierItemPrice,
  spansSites: true,
};

// The purchasing organization's quotations for a supplier: it records them and posts them to itself or its sites
export const quotationsBinding: SupplierQuotationsBinding = {
  permissions: { view: PO_SUPPLIERS.quotations.view, mrpView: SITE_INVENTORY_ITEMS.mrp.view },
  useTable: useSupplierQuotationsTable,
  tableKey: PO_SUPPLIER_QUOTATIONS_TABLE_KEY,
  tableSlug: (supplierId) => `commerce-po-supplier-${supplierId}-quotations`,
  useQuotationPath: () => quotationPath,
  emptyState: {
    title: 'No quotations',
    description:
      "Record the supplier's quotation, add its lines, then post it to make them the purchasing organization's prices.",
  },
  useQuotationRef,
  useQuotation: useSupplierQuotation,
  useQuotationCounts: useSupplierQuotationCounts,
  quotationKey: PO_SUPPLIER_QUOTATION_KEY,
  useSupplierName,
  authoring: {
    permissions: {
      add: PO_SUPPLIERS.quotations.add,
      edit: PO_SUPPLIERS.quotations.edit,
      delete: PO_SUPPLIERS.quotations.delete,
      post: PO_SUPPLIERS.quotations.post,
      mrpEdit: SITE_INVENTORY_ITEMS.mrp.edit,
    },
    useCurrencies: useSupplierCurrencies,
    useCreate: useCreateSupplierQuotation,
    useUpdate: useUpdateSupplierQuotation,
    useDelete: useDeleteSupplierQuotation,
    useAddItem: useAddSupplierQuotationItem,
    useUpdateItem: useUpdateSupplierQuotationItem,
    useRemoveItem: useRemoveSupplierQuotationItem,
    usePost: usePostSupplierQuotation,
    useRemovePosting: useRemoveSupplierQuotationPosting,
  },
};
