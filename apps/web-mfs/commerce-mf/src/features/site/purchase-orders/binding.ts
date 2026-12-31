import { SITE_PURCHASE_ORDERS } from '@vritti/commerce-permissions/purchase-orders';
import type { PurchaseOrdersBinding } from '@/components/purchase-orders/bindings';
import { readOnlyMutation } from '@/components/purchase-orders/readOnly';
import {
  PURCHASE_ORDER_GOODS_RECEIPTS_TABLE_KEY,
  PURCHASE_ORDER_INBOUND_DELIVERIES_TABLE_KEY,
  PURCHASE_ORDER_ITEMS_TABLE_KEY,
  PURCHASE_ORDERS_TABLE_KEY,
  useCompletePurchaseOrderDelivery,
  useDownloadPurchaseOrderPdf,
  usePurchaseOrder,
  usePurchaseOrderCounts,
  usePurchaseOrderDeliveryCosts,
  usePurchaseOrderGoodsReceiptsTable,
  usePurchaseOrderInboundDeliveriesTable,
  usePurchaseOrderItemIds,
  usePurchaseOrderItemsTable,
  usePurchaseOrderProblems,
  usePurchaseOrderScheduleLines,
  usePurchaseOrderSupplyCost,
  usePurchaseOrdersTable,
} from '@/hooks/site/purchase-orders';
import { SiteSupplierSelector } from '@/selectors/site-supplier';
import { SupplierFilter } from '@/selectors/supplier';

// A site never asks for a new line's defaults: its purchasing org changes its orders' lines
function useNoItemDefaults() {
  return { data: undefined, isFetching: false };
}

// The session site's purchase orders: it reads them, receives against them and marks their delivery completed; its
// purchasing org raises and changes them
export const binding: PurchaseOrdersBinding = {
  permissions: SITE_PURCHASE_ORDERS,
  spansSites: false,
  picksPurchasingOrg: false,
  receiveOnly: true,
  suppliers: { Selector: SiteSupplierSelector, Filter: SupplierFilter },

  tableKey: PURCHASE_ORDERS_TABLE_KEY,
  tableSlug: 'commerce-site-purchase-orders',
  itemsTableKey: PURCHASE_ORDER_ITEMS_TABLE_KEY,
  itemsTableSlug: (id) => `commerce-purchase-order-${id}-items`,
  goodsReceiptsTableKey: PURCHASE_ORDER_GOODS_RECEIPTS_TABLE_KEY,
  goodsReceiptsTableSlug: (id) => `commerce-purchase-order-${id}-goods-receipts`,
  inboundDeliveriesTableKey: PURCHASE_ORDER_INBOUND_DELIVERIES_TABLE_KEY,
  inboundDeliveriesTableSlug: (id) => `commerce-site-purchase-order-${id}-inbound-deliveries`,

  useTable: usePurchaseOrdersTable,
  usePurchaseOrder,
  usePurchaseOrderCounts,
  useItemIds: usePurchaseOrderItemIds,
  useItemDefaults: useNoItemDefaults,
  useItemsTable: usePurchaseOrderItemsTable,
  useGoodsReceiptsTable: usePurchaseOrderGoodsReceiptsTable,
  useInboundDeliveriesTable: usePurchaseOrderInboundDeliveriesTable,
  useProblems: usePurchaseOrderProblems,
  useSupplyCost: usePurchaseOrderSupplyCost,
  useScheduleLines: usePurchaseOrderScheduleLines,

  useCreate: readOnlyMutation(),
  useAddItem: readOnlyMutation(),
  useUpdateItem: readOnlyMutation(),
  useSetItemControls: readOnlyMutation(),
  useRemoveItem: readOnlyMutation(),
  useDeliveryCosts: usePurchaseOrderDeliveryCosts,
  useAddDeliveryCost: readOnlyMutation(),
  useUpdateDeliveryCost: readOnlyMutation(),
  useWorkOutDeliveryCostsAgain: readOnlyMutation(),
  useSetDeliveryCostReceiptPayee: readOnlyMutation(),
  useRemoveDeliveryCost: readOnlyMutation(),
  useRemoveScheduleLine: readOnlyMutation(),
  useCancelScheduleLine: readOnlyMutation(),
  useUpdateNotes: readOnlyMutation(),
  useUpdateSupplierContact: readOnlyMutation(),
  useChangeSupplier: readOnlyMutation(),
  useChangeExchangeRate: readOnlyMutation(),
  useSetConversionRate: readOnlyMutation(),
  useConfirm: readOnlyMutation(),
  useCancel: readOnlyMutation(),
  useSend: readOnlyMutation(),
  useApprove: readOnlyMutation(),
  useReject: readOnlyMutation(),
  useBackToDraft: readOnlyMutation(),
  useUpdateTaxDate: readOnlyMutation(),
  useSendEmail: readOnlyMutation(),
  useCompleteDelivery: useCompletePurchaseOrderDelivery,
  useDelete: readOnlyMutation(),
  useDownloadPdf: useDownloadPurchaseOrderPdf,
};
