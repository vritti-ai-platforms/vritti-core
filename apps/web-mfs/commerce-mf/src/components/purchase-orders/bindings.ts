import type { SelectorFilterComponent } from '@vritti/quantum-ui/Select';
import type { ComponentType } from 'react';
import type { SupplierBillingPath } from '@/components/supplier-billing/types';
import type { PurchaseOrderDetail } from '@/schemas/purchase-orders';
import type { SupplierPicker } from '@/selectors/supplier';
import type {
  PurchaseOrderPermissions,
  UseAddPurchaseOrderDeliveryCost,
  UseAddPurchaseOrderItem,
  UseApprovePurchaseOrder,
  UseCancelPurchaseOrder,
  UseChangePurchaseOrderExchangeRate,
  UseChangePurchaseOrderSupplier,
  UseCompletePurchaseOrderDelivery,
  UseConfirmPurchaseOrder,
  UseCreatePurchaseOrder,
  UseDeletePurchaseOrder,
  UseDownloadPurchaseOrderPdf,
  UseMovePurchaseOrderBackToDraft,
  UsePurchaseOrder,
  UsePurchaseOrderCounts,
  UsePurchaseOrderDeliveryCosts,
  UsePurchaseOrderGoodsReceiptsTable,
  UsePurchaseOrderInboundDeliveriesTable,
  UsePurchaseOrderItemDefaults,
  UsePurchaseOrderItemIds,
  UsePurchaseOrderItemsTable,
  UsePurchaseOrderProblems,
  UsePurchaseOrderScheduleLineAction,
  UsePurchaseOrderScheduleLines,
  UsePurchaseOrderSupplyCost,
  UsePurchaseOrdersTable,
  UseRejectPurchaseOrder,
  UseRemovePurchaseOrderDeliveryCost,
  UseRemovePurchaseOrderItem,
  UseSendPurchaseOrder,
  UseSendPurchaseOrderEmail,
  UseSetDeliveryCostReceiptPayee,
  UseSetPurchaseOrderConversionRate,
  UseSetPurchaseOrderItemControls,
  UseUpdatePurchaseOrderDeliveryCost,
  UseUpdatePurchaseOrderItem,
  UseUpdatePurchaseOrderNotes,
  UseUpdatePurchaseOrderSupplierContact,
  UseUpdatePurchaseOrderTaxDate,
  UseWorkOutDeliveryCostsAgain,
} from './types';

export interface PurchaseOrderSuppliersBinding {
  Selector: SupplierPicker;
  Filter: SelectorFilterComponent;
}

export interface PurchaseOrderBillingBinding {
  permission: string;
  Tab: ComponentType<{ purchaseOrder: PurchaseOrderDetail }>;
  invoicePath: SupplierBillingPath;
}

export interface PurchaseOrdersBinding {
  permissions: PurchaseOrderPermissions;
  spansSites: boolean;
  // A legal entity picks the purchasing org an order is raised in; a purchasing org raises its own
  picksPurchasingOrg: boolean;
  // A site reads its orders, prints them, receives against them and marks their delivery completed; its purchasing org
  // raises, changes, sends and approves them
  receiveOnly?: boolean;
  suppliers: PurchaseOrderSuppliersBinding;
  invoices?: PurchaseOrderBillingBinding;

  tableKey: readonly unknown[];
  tableSlug: string;
  itemsTableKey: (id: string) => readonly unknown[];
  itemsTableSlug: (id: string) => string;
  goodsReceiptsTableKey: (id: string) => readonly unknown[];
  goodsReceiptsTableSlug: (id: string) => string;
  inboundDeliveriesTableKey: (id: string) => readonly unknown[];
  inboundDeliveriesTableSlug: (id: string) => string;

  useTable: UsePurchaseOrdersTable;
  usePurchaseOrder: UsePurchaseOrder;
  usePurchaseOrderCounts: UsePurchaseOrderCounts;
  useItemIds: UsePurchaseOrderItemIds;
  useItemDefaults: UsePurchaseOrderItemDefaults;
  useItemsTable: UsePurchaseOrderItemsTable;
  useGoodsReceiptsTable: UsePurchaseOrderGoodsReceiptsTable;
  useInboundDeliveriesTable: UsePurchaseOrderInboundDeliveriesTable;
  useProblems: UsePurchaseOrderProblems;
  useSupplyCost: UsePurchaseOrderSupplyCost;
  useScheduleLines: UsePurchaseOrderScheduleLines;

  useCreate: UseCreatePurchaseOrder;
  useAddItem: UseAddPurchaseOrderItem;
  useUpdateItem: UseUpdatePurchaseOrderItem;
  useSetItemControls: UseSetPurchaseOrderItemControls;
  useRemoveItem: UseRemovePurchaseOrderItem;
  useDeliveryCosts: UsePurchaseOrderDeliveryCosts;
  useAddDeliveryCost: UseAddPurchaseOrderDeliveryCost;
  useUpdateDeliveryCost: UseUpdatePurchaseOrderDeliveryCost;
  useWorkOutDeliveryCostsAgain: UseWorkOutDeliveryCostsAgain;
  useSetDeliveryCostReceiptPayee: UseSetDeliveryCostReceiptPayee;
  useRemoveDeliveryCost: UseRemovePurchaseOrderDeliveryCost;
  useRemoveScheduleLine: UsePurchaseOrderScheduleLineAction;
  useCancelScheduleLine: UsePurchaseOrderScheduleLineAction;
  useUpdateNotes: UseUpdatePurchaseOrderNotes;
  useUpdateSupplierContact: UseUpdatePurchaseOrderSupplierContact;
  useChangeSupplier: UseChangePurchaseOrderSupplier;
  useChangeExchangeRate: UseChangePurchaseOrderExchangeRate;
  useSetConversionRate: UseSetPurchaseOrderConversionRate;
  useConfirm: UseConfirmPurchaseOrder;
  useCancel: UseCancelPurchaseOrder;
  useSend: UseSendPurchaseOrder;
  useApprove: UseApprovePurchaseOrder;
  useReject: UseRejectPurchaseOrder;
  useBackToDraft: UseMovePurchaseOrderBackToDraft;
  useUpdateTaxDate: UseUpdatePurchaseOrderTaxDate;
  useSendEmail: UseSendPurchaseOrderEmail;
  useCompleteDelivery: UseCompletePurchaseOrderDelivery;
  useDelete: UseDeletePurchaseOrder;
  useDownloadPdf: UseDownloadPurchaseOrderPdf;
}
