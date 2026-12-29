import { COMMERCE_ACTIVITY_SUBJECT_TYPES } from '@vritti/commerce-activities';
import { ACTIVITY_ACTOR_TYPES, ACTIVITY_PLATFORMS } from '@vritti/platform/activity';
import { commerceSchema } from './commerce-schema';

export const fulfilmentTypeEnum = commerceSchema.enum('fulfilment_type', ['STOCK', 'ASSEMBLY', 'COMPOSITE', 'SERVICE']);

export type FulfilmentType = (typeof fulfilmentTypeEnum.enumValues)[number];

export const FulfilmentTypeValues = {
  STOCK: 'STOCK' as const,
  ASSEMBLY: 'ASSEMBLY' as const,
  COMPOSITE: 'COMPOSITE' as const,
  SERVICE: 'SERVICE' as const,
};

export const BOM_RULES = {
  [FulfilmentTypeValues.STOCK]: { min: 1, max: 1 },
  [FulfilmentTypeValues.ASSEMBLY]: { min: 1, max: Number.POSITIVE_INFINITY },
  [FulfilmentTypeValues.COMPOSITE]: { min: 1, max: Number.POSITIVE_INFINITY },
  [FulfilmentTypeValues.SERVICE]: { min: 0, max: Number.POSITIVE_INFINITY },
} as const;

export const orderSourceEnum = commerceSchema.enum('order_source', ['ONLINE', 'WALK_IN', 'STAFF', 'PURCHASE_ORDER']);
// OPEN → PAID → CONVERTED; it ends unpaid as EXPIRED (its 30-minute window closed) or CANCELLED (the shopper cancelled
// or replaced it) — a late payment still converts either, unless the checkout was replaced
export const checkoutStatusEnum = commerceSchema.enum('checkout_status', [
  'OPEN',
  'PAID',
  'CONVERTED',
  'EXPIRED',
  'CANCELLED',
]);
// Where the order stands with the seller: still to go, gone in full or in part (the rest cancelled), cancelled, coming
// back. Packing and shipping are its deliveries'. A pause is the order's on_hold flag, not a status
export const orderStatusEnum = commerceSchema.enum('order_status', [
  'UNFULFILLED',
  'FULFILLED',
  'PARTIALLY_FULFILLED',
  'CANCELLED_BEFORE_FULFILLMENT',
  'CANCELLED_AFTER_FULFILLMENT',
  'RETURN_INITIATED',
  'RETURNED',
]);
// Where the order's money stands. UNPAID is an order staff took with nothing paid yet, COD one to be paid in cash at
// delivery, COD_PAID one whose cash was collected
export const orderPaymentStatusEnum = commerceSchema.enum('order_payment_status', [
  'UNPAID',
  'PAID',
  'PARTIALLY_PAID',
  'COD',
  'COD_PAID',
  'REFUND_INITIATED',
  'PARTIALLY_REFUNDED',
  'REFUNDED',
  'REFUND_FAILED',
]);

export type OrderSource = (typeof orderSourceEnum.enumValues)[number];
export type OrderStatus = (typeof orderStatusEnum.enumValues)[number];
export type OrderPaymentStatus = (typeof orderPaymentStatusEnum.enumValues)[number];
export type CheckoutStatus = (typeof checkoutStatusEnum.enumValues)[number];

export const orderPaymentMethodEnum = commerceSchema.enum('order_payment_method', [
  'CASH',
  'UPI',
  'BANK_TRANSFER',
  'CARD',
  'OTHER',
]);
export type OrderPaymentMethod = (typeof orderPaymentMethodEnum.enumValues)[number];
export const OrderPaymentMethodValues = {
  CASH: 'CASH',
  UPI: 'UPI',
  BANK_TRANSFER: 'BANK_TRANSFER',
  CARD: 'CARD',
  OTHER: 'OTHER',
} as const satisfies Record<OrderPaymentMethod, OrderPaymentMethod>;

export const OrderSourceValues = {
  ONLINE: 'ONLINE' as const,
  WALK_IN: 'WALK_IN' as const,
  STAFF: 'STAFF' as const,
  PURCHASE_ORDER: 'PURCHASE_ORDER' as const,
};

export const OrderStatusValues = {
  UNFULFILLED: 'UNFULFILLED' as const,
  FULFILLED: 'FULFILLED' as const,
  PARTIALLY_FULFILLED: 'PARTIALLY_FULFILLED' as const,
  CANCELLED_BEFORE_FULFILLMENT: 'CANCELLED_BEFORE_FULFILLMENT' as const,
  CANCELLED_AFTER_FULFILLMENT: 'CANCELLED_AFTER_FULFILLMENT' as const,
  RETURN_INITIATED: 'RETURN_INITIATED' as const,
  RETURNED: 'RETURNED' as const,
};

export const outboundDeliveryKindEnum = commerceSchema.enum('outbound_delivery_kind', [
  'SALE',
  'TRANSFER',
  'INTERCOMPANY',
]);
export type OutboundDeliveryKind = (typeof outboundDeliveryKindEnum.enumValues)[number];
export const OutboundDeliveryKindValues = {
  SALE: 'SALE',
  TRANSFER: 'TRANSFER',
  INTERCOMPANY: 'INTERCOMPANY',
} as const satisfies Record<OutboundDeliveryKind, OutboundDeliveryKind>;

export const outboundDeliveryStatusEnum = commerceSchema.enum('outbound_delivery_status', [
  'WAITING',
  'PACKING',
  'PACKED',
  'READY_FOR_PICKUP',
  'SHIPPED',
  'CANCELLED',
]);
export type OutboundDeliveryStatus = (typeof outboundDeliveryStatusEnum.enumValues)[number];
export const OutboundDeliveryStatusValues = {
  WAITING: 'WAITING',
  PACKING: 'PACKING',
  PACKED: 'PACKED',
  READY_FOR_PICKUP: 'READY_FOR_PICKUP',
  SHIPPED: 'SHIPPED',
  CANCELLED: 'CANCELLED',
} as const satisfies Record<OutboundDeliveryStatus, OutboundDeliveryStatus>;

export const deliveryShipmentStatusEnum = commerceSchema.enum('delivery_shipment_status', [
  'NOT_SHIPPED',
  'PICKUP_PENDING',
  'IN_TRANSIT',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'DELIVERY_FAILED',
  'RETURNING',
  'RETURNED',
  'LOST',
  'CANCELLED',
]);
export type DeliveryShipmentStatus = (typeof deliveryShipmentStatusEnum.enumValues)[number];
export const DeliveryShipmentStatusValues = {
  NOT_SHIPPED: 'NOT_SHIPPED',
  PICKUP_PENDING: 'PICKUP_PENDING',
  IN_TRANSIT: 'IN_TRANSIT',
  OUT_FOR_DELIVERY: 'OUT_FOR_DELIVERY',
  DELIVERED: 'DELIVERED',
  DELIVERY_FAILED: 'DELIVERY_FAILED',
  RETURNING: 'RETURNING',
  RETURNED: 'RETURNED',
  LOST: 'LOST',
  CANCELLED: 'CANCELLED',
} as const satisfies Record<DeliveryShipmentStatus, DeliveryShipmentStatus>;

export const OrderPaymentStatusValues = {
  UNPAID: 'UNPAID' as const,
  PAID: 'PAID' as const,
  PARTIALLY_PAID: 'PARTIALLY_PAID' as const,
  COD: 'COD' as const,
  COD_PAID: 'COD_PAID' as const,
  REFUND_INITIATED: 'REFUND_INITIATED' as const,
  PARTIALLY_REFUNDED: 'PARTIALLY_REFUNDED' as const,
  REFUNDED: 'REFUNDED' as const,
  REFUND_FAILED: 'REFUND_FAILED' as const,
};

export const CheckoutStatusValues = {
  OPEN: 'OPEN' as const,
  PAID: 'PAID' as const,
  CONVERTED: 'CONVERTED' as const,
  EXPIRED: 'EXPIRED' as const,
  CANCELLED: 'CANCELLED' as const,
};

// SHIPPING is where a packed order waits for its courier: stock there is still on hand, held for the order
export const locationRoleEnum = commerceSchema.enum('location_role', [
  'STORAGE',
  'RESERVED_STORAGE',
  'ZONE',
  'SHIPPING',
  'TRANSIT',
]);
export const LocationRoleValues = {
  STORAGE: 'STORAGE' as const,
  RESERVED_STORAGE: 'RESERVED_STORAGE' as const,
  ZONE: 'ZONE' as const,
  SHIPPING: 'SHIPPING' as const,
  TRANSIT: 'TRANSIT' as const,
};
export type LocationRole = (typeof locationRoleEnum.enumValues)[number];

export const storageCapacityCheckEnum = commerceSchema.enum('storage_capacity_check', ['NONE', 'WARN', 'BLOCK']);
export type StorageCapacityCheck = (typeof storageCapacityCheckEnum.enumValues)[number];
export const StorageCapacityCheckValues = {
  NONE: 'NONE',
  WARN: 'WARN',
  BLOCK: 'BLOCK',
} as const satisfies Record<StorageCapacityCheck, StorageCapacityCheck>;

export const categoryRoleEnum = commerceSchema.enum('category_role', ['GROUP', 'CATEGORY']);
export const CategoryRoleValues = {
  GROUP: 'GROUP' as const,
  CATEGORY: 'CATEGORY' as const,
};
export type CategoryRole = (typeof categoryRoleEnum.enumValues)[number];

export const propertyTypeEnum = commerceSchema.enum('property_type', [
  'TEXT',
  'NUMBER',
  'BOOLEAN',
  'DATE',
  'VALUE_LIST',
]);
export type PropertyType = (typeof propertyTypeEnum.enumValues)[number];
export const PropertyTypeValues = {
  TEXT: 'TEXT',
  NUMBER: 'NUMBER',
  BOOLEAN: 'BOOLEAN',
  DATE: 'DATE',
  VALUE_LIST: 'VALUE_LIST',
} as const satisfies Record<PropertyType, PropertyType>;

export const taxIdTypeEnum = commerceSchema.enum('tax_id_type', ['GST', 'VAT', 'EIN', 'SALES_TAX', 'OTHER']);
export const TaxIdTypeValues = {
  GST: 'GST' as const,
  VAT: 'VAT' as const,
  EIN: 'EIN' as const,
  SALES_TAX: 'SALES_TAX' as const,
  OTHER: 'OTHER' as const,
};
export type TaxIdType = (typeof taxIdTypeEnum.enumValues)[number];

export const inventoryItemTypeEnum = commerceSchema.enum('inventory_item_type', [
  'RAW_MATERIAL',
  'SEMI_FINISHED',
  'FINISHED_GOOD',
  'PACKAGING',
  'CONSUMABLE',
]);
export const InventoryItemTypeValues = {
  RAW_MATERIAL: 'RAW_MATERIAL' as const,
  SEMI_FINISHED: 'SEMI_FINISHED' as const,
  FINISHED_GOOD: 'FINISHED_GOOD' as const,
  PACKAGING: 'PACKAGING' as const,
  CONSUMABLE: 'CONSUMABLE' as const,
};
export type InventoryItemType = (typeof inventoryItemTypeEnum.enumValues)[number];

export const inventoryTrackingEnum = commerceSchema.enum('inventory_tracking', [
  'QUANTITY',
  'LOT',
  'LOT_SERIAL',
  'SERIAL',
]);
export type InventoryTracking = (typeof inventoryTrackingEnum.enumValues)[number];
export const InventoryTrackingValues = {
  QUANTITY: 'QUANTITY',
  LOT: 'LOT',
  SERIAL: 'SERIAL',
  LOT_SERIAL: 'LOT_SERIAL',
} as const satisfies Record<InventoryTracking, InventoryTracking>;

export const inventoryPickStrategyEnum = commerceSchema.enum('inventory_pick_strategy', ['NONE', 'FIFO', 'FEFO']);
export type InventoryPickStrategy = (typeof inventoryPickStrategyEnum.enumValues)[number];
export const InventoryPickStrategyValues = {
  NONE: 'NONE',
  FIFO: 'FIFO',
  FEFO: 'FEFO',
} as const satisfies Record<InventoryPickStrategy, InventoryPickStrategy>;

// DAMAGED is a unit written off as damaged: it has left stock like a consumed one, and keeps saying why
export const serialStatusEnum = commerceSchema.enum('quant_item_status', [
  'AVAILABLE',
  'RESERVED',
  'CONSUMED',
  'DAMAGED',
]);
export const SerialStatusValues = {
  AVAILABLE: 'AVAILABLE' as const,
  RESERVED: 'RESERVED' as const,
  CONSUMED: 'CONSUMED' as const,
  DAMAGED: 'DAMAGED' as const,
};
export type SerialStatus = (typeof serialStatusEnum.enumValues)[number];

export const inventoryItemLedgerTypeEnum = commerceSchema.enum('inventory_item_ledger_type', [
  'GOODS_RECEIPT',
  'ORDER_RESERVE',
  'ORDER_DEDUCT',
  'ORDER_CANCEL',
  'ADJUSTMENT',
  'CONVERSION_INPUT',
  'CONVERSION_OUTPUT',
  'TRANSFER_OUT',
  'TRANSFER_IN',
  'OPENING_STOCK',
]);
export const InventoryItemLedgerTypeValues = {
  GOODS_RECEIPT: 'GOODS_RECEIPT' as const,
  ORDER_RESERVE: 'ORDER_RESERVE' as const,
  ORDER_DEDUCT: 'ORDER_DEDUCT' as const,
  ORDER_CANCEL: 'ORDER_CANCEL' as const,
  ADJUSTMENT: 'ADJUSTMENT' as const,
  CONVERSION_INPUT: 'CONVERSION_INPUT' as const,
  CONVERSION_OUTPUT: 'CONVERSION_OUTPUT' as const,
  TRANSFER_OUT: 'TRANSFER_OUT' as const,
  TRANSFER_IN: 'TRANSFER_IN' as const,
  OPENING_STOCK: 'OPENING_STOCK' as const,
};
export type InventoryItemLedgerType = (typeof inventoryItemLedgerTypeEnum.enumValues)[number];

export const inventoryItemLedgerReferenceTypeEnum = commerceSchema.enum('inventory_item_ledger_reference_type', [
  'GOODS_RECEIPT',
  'STOCK_ADJUSTMENT',
  'CONVERSION',
  'STOCK_TRANSFER',
  'ORDER',
]);
export const InventoryItemLedgerReferenceTypeValues = {
  GOODS_RECEIPT: 'GOODS_RECEIPT' as const,
  STOCK_ADJUSTMENT: 'STOCK_ADJUSTMENT' as const,
  CONVERSION: 'CONVERSION' as const,
  STOCK_TRANSFER: 'STOCK_TRANSFER' as const,
  ORDER: 'ORDER' as const,
};
export type InventoryItemLedgerReferenceType = (typeof inventoryItemLedgerReferenceTypeEnum.enumValues)[number];

export const purchaseOrderStatusEnum = commerceSchema.enum('purchase_order_status', [
  'PENDING_APPROVAL',
  'APPROVED',
  'REJECTED',
  'DRAFT',
  'SENT',
  'CONFIRMED',
  'DELIVERY_COMPLETED',
  'CANCELLED',
]);
export const PurchaseOrderStatusValues = {
  PENDING_APPROVAL: 'PENDING_APPROVAL' as const,
  APPROVED: 'APPROVED' as const,
  REJECTED: 'REJECTED' as const,
  DRAFT: 'DRAFT' as const,
  SENT: 'SENT' as const,
  CONFIRMED: 'CONFIRMED' as const,
  DELIVERY_COMPLETED: 'DELIVERY_COMPLETED' as const,
  CANCELLED: 'CANCELLED' as const,
};
export type PurchaseOrderStatus = (typeof purchaseOrderStatusEnum.enumValues)[number];

export const purchaseOrderReceiptStatusEnum = commerceSchema.enum('purchase_order_receipt_status', [
  'NOT_RECEIVED',
  'PARTIAL',
  'RECEIVED',
]);
export type PurchaseOrderReceiptStatus = (typeof purchaseOrderReceiptStatusEnum.enumValues)[number];
export const PurchaseOrderReceiptStatusValues = {
  NOT_RECEIVED: 'NOT_RECEIVED',
  PARTIAL: 'PARTIAL',
  RECEIVED: 'RECEIVED',
} as const satisfies Record<PurchaseOrderReceiptStatus, PurchaseOrderReceiptStatus>;

export const purchaseOrderBillingStatusEnum = commerceSchema.enum('purchase_order_invoice_status', [
  'NOTHING_TO_INVOICE',
  'TO_INVOICE',
  'PARTIAL',
  'INVOICED',
]);
export type PurchaseOrderBillingStatus = (typeof purchaseOrderBillingStatusEnum.enumValues)[number];
export const PurchaseOrderBillingStatusValues = {
  NOTHING_TO_INVOICE: 'NOTHING_TO_INVOICE',
  TO_INVOICE: 'TO_INVOICE',
  PARTIAL: 'PARTIAL',
  INVOICED: 'INVOICED',
} as const satisfies Record<PurchaseOrderBillingStatus, PurchaseOrderBillingStatus>;

export const goodsReceiptStatusEnum = commerceSchema.enum('goods_receipt_status', ['DRAFT', 'POSTED']);
export const GoodsReceiptStatusValues = {
  DRAFT: 'DRAFT' as const,
  POSTED: 'POSTED' as const,
};
export type GoodsReceiptStatus = (typeof goodsReceiptStatusEnum.enumValues)[number];

export const transitLossBearerEnum = commerceSchema.enum('transit_loss_bearer', ['SUPPLYING', 'RECEIVING']);
export type TransitLossBearer = (typeof transitLossBearerEnum.enumValues)[number];
export const TransitLossBearerValues = {
  SUPPLYING: 'SUPPLYING',
  RECEIVING: 'RECEIVING',
} as const satisfies Record<TransitLossBearer, TransitLossBearer>;

export const inboundDeliveryStatusEnum = commerceSchema.enum('inbound_delivery_status', [
  'PLANNED',
  'IN_TRANSIT',
  'ARRIVED',
  'PARTIALLY_RECEIVED',
  'RECEIVED',
  'CANCELLED',
]);
export const InboundDeliveryStatusValues = {
  PLANNED: 'PLANNED' as const,
  IN_TRANSIT: 'IN_TRANSIT' as const,
  ARRIVED: 'ARRIVED' as const,
  PARTIALLY_RECEIVED: 'PARTIALLY_RECEIVED' as const,
  RECEIVED: 'RECEIVED' as const,
  CANCELLED: 'CANCELLED' as const,
};
export type InboundDeliveryStatus = (typeof inboundDeliveryStatusEnum.enumValues)[number];

export const inboundDeliverySourceEnum = commerceSchema.enum('inbound_delivery_source', [
  'ANNOUNCED',
  'GOODS_RECEIPT',
  'SUPPLIER_BILLING',
  'SHIPPED',
]);
export const InboundDeliverySourceValues = {
  ANNOUNCED: 'ANNOUNCED' as const,
  GOODS_RECEIPT: 'GOODS_RECEIPT' as const,
  SUPPLIER_BILLING: 'SUPPLIER_BILLING' as const,
  SHIPPED: 'SHIPPED' as const,
};
export type InboundDeliverySource = (typeof inboundDeliverySourceEnum.enumValues)[number];

export const supplierBillingDocumentTypeEnum = commerceSchema.enum('supplier_billing_document_type', [
  'INVOICE',
  'CREDIT_NOTE',
  'DEBIT_NOTE',
  'DOWN_PAYMENT_REQUEST',
]);
export type SupplierBillingDocumentType = (typeof supplierBillingDocumentTypeEnum.enumValues)[number];
export const SupplierBillingDocumentTypeValues = {
  INVOICE: 'INVOICE',
  CREDIT_NOTE: 'CREDIT_NOTE',
  DEBIT_NOTE: 'DEBIT_NOTE',
  DOWN_PAYMENT_REQUEST: 'DOWN_PAYMENT_REQUEST',
} as const satisfies Record<SupplierBillingDocumentType, SupplierBillingDocumentType>;

export const supplierBillingStatusEnum = commerceSchema.enum('supplier_billing_status', [
  'DRAFT',
  'POSTED',
  'CANCELLED',
]);
export const SupplierBillingStatusValues = {
  DRAFT: 'DRAFT' as const,
  POSTED: 'POSTED' as const,
  CANCELLED: 'CANCELLED' as const,
};
export type SupplierBillingStatus = (typeof supplierBillingStatusEnum.enumValues)[number];

export const supplierBillingSourceEnum = commerceSchema.enum('supplier_billing_source', [
  'ENTERED',
  'SELF_INVOICED',
  'INTERCOMPANY',
]);
export type SupplierBillingSource = (typeof supplierBillingSourceEnum.enumValues)[number];
export const SupplierBillingSourceValues = {
  ENTERED: 'ENTERED',
  SELF_INVOICED: 'SELF_INVOICED',
  INTERCOMPANY: 'INTERCOMPANY',
} as const satisfies Record<SupplierBillingSource, SupplierBillingSource>;

export const supplierBillingPaymentStatusEnum = commerceSchema.enum('supplier_billing_payment_status', [
  'UNPAID',
  'PARTIAL',
  'PAID',
]);
export type SupplierBillingPaymentStatus = (typeof supplierBillingPaymentStatusEnum.enumValues)[number];
export const SupplierBillingPaymentStatusValues = {
  UNPAID: 'UNPAID',
  PARTIAL: 'PARTIAL',
  PAID: 'PAID',
} as const satisfies Record<SupplierBillingPaymentStatus, SupplierBillingPaymentStatus>;

export const supplierBillingLineTypeEnum = commerceSchema.enum('supplier_billing_line_type', [
  'ITEM',
  'CHARGE',
  'DELIVERY_COST',
  'IMPORT_COST',
  'DUTY_REIMBURSEMENT',
]);
export type SupplierBillingLineType = (typeof supplierBillingLineTypeEnum.enumValues)[number];
export const SupplierBillingLineTypeValues = {
  ITEM: 'ITEM',
  CHARGE: 'CHARGE',
  DELIVERY_COST: 'DELIVERY_COST',
  IMPORT_COST: 'IMPORT_COST',
  DUTY_REIMBURSEMENT: 'DUTY_REIMBURSEMENT',
} as const satisfies Record<SupplierBillingLineType, SupplierBillingLineType>;

export const supplierBillingHoldCodeEnum = commerceSchema.enum('supplier_billing_hold_code', [
  'PRICE_DIFFERS',
  'QTY_NOT_RECEIVED',
  'INVOICED_MORE_THAN_ORDERED',
  'FREE_SHORT',
  'RATE_DIFFERS',
  'QTY_NOT_RELEASED',
  'SHORT_EXPIRY',
  'MRP_DIFFERS',
]);
export type SupplierBillingHoldCode = (typeof supplierBillingHoldCodeEnum.enumValues)[number];
export const SupplierBillingHoldCodeValues = {
  PRICE_DIFFERS: 'PRICE_DIFFERS',
  QTY_NOT_RECEIVED: 'QTY_NOT_RECEIVED',
  INVOICED_MORE_THAN_ORDERED: 'INVOICED_MORE_THAN_ORDERED',
  FREE_SHORT: 'FREE_SHORT',
  RATE_DIFFERS: 'RATE_DIFFERS',
  QTY_NOT_RELEASED: 'QTY_NOT_RELEASED',
  SHORT_EXPIRY: 'SHORT_EXPIRY',
  MRP_DIFFERS: 'MRP_DIFFERS',
} as const satisfies Record<SupplierBillingHoldCode, SupplierBillingHoldCode>;

export const supplierBillingHoldStatusEnum = commerceSchema.enum('supplier_billing_hold_status', [
  'OPEN',
  'RELEASED',
  'RESOLVED',
]);
export type SupplierBillingHoldStatus = (typeof supplierBillingHoldStatusEnum.enumValues)[number];
export const SupplierBillingHoldStatusValues = {
  OPEN: 'OPEN',
  RELEASED: 'RELEASED',
  RESOLVED: 'RESOLVED',
} as const satisfies Record<SupplierBillingHoldStatus, SupplierBillingHoldStatus>;

export const purchaseConfirmationEnum = commerceSchema.enum('purchase_confirmation', [
  'NONE',
  'ORDER_CONFIRMATION',
  'INBOUND_DELIVERY',
]);
export type PurchaseConfirmation = (typeof purchaseConfirmationEnum.enumValues)[number];
export const PurchaseConfirmationValues = {
  NONE: 'NONE',
  ORDER_CONFIRMATION: 'ORDER_CONFIRMATION',
  INBOUND_DELIVERY: 'INBOUND_DELIVERY',
} as const satisfies Record<PurchaseConfirmation, PurchaseConfirmation>;

export const purchaseInvoicingEnum = commerceSchema.enum('purchase_invoicing', [
  'SUPPLIER_INVOICE',
  'INVOICE_WITH_GOODS',
  'SELF_INVOICING',
]);
export type PurchaseInvoicing = (typeof purchaseInvoicingEnum.enumValues)[number];
export const PurchaseInvoicingValues = {
  SUPPLIER_INVOICE: 'SUPPLIER_INVOICE',
  INVOICE_WITH_GOODS: 'INVOICE_WITH_GOODS',
  SELF_INVOICING: 'SELF_INVOICING',
} as const satisfies Record<PurchaseInvoicing, PurchaseInvoicing>;

// What a supplier's invoice of an order line is matched to: the goods received of it, or the order, so that an invoice
// arriving before the goods can be entered and waits for them
export const purchaseInvoiceMatchingEnum = commerceSchema.enum('purchase_invoice_matching', [
  'GOODS_RECEIPT',
  'PURCHASE_ORDER',
]);
export type PurchaseInvoiceMatching = (typeof purchaseInvoiceMatchingEnum.enumValues)[number];
export const PurchaseInvoiceMatchingValues = {
  GOODS_RECEIPT: 'GOODS_RECEIPT',
  PURCHASE_ORDER: 'PURCHASE_ORDER',
} as const satisfies Record<PurchaseInvoiceMatching, PurchaseInvoiceMatching>;

// Whether a receipt item completes its order line's delivery: by the line's short delivery tolerance, or as chosen
export const receiptDeliveryCompletionEnum = commerceSchema.enum('receipt_delivery_completion', [
  'AUTOMATIC',
  'COMPLETED',
  'MORE_EXPECTED',
]);
export type ReceiptDeliveryCompletion = (typeof receiptDeliveryCompletionEnum.enumValues)[number];
export const ReceiptDeliveryCompletionValues = {
  AUTOMATIC: 'AUTOMATIC',
  COMPLETED: 'COMPLETED',
  MORE_EXPECTED: 'MORE_EXPECTED',
} as const satisfies Record<ReceiptDeliveryCompletion, ReceiptDeliveryCompletion>;

export const purchaseOrderingEnum = commerceSchema.enum('purchase_ordering', [
  'ORDER_REQUIRED',
  'RECEIPT_WITHOUT_ORDER_ALLOWED',
]);
export type PurchaseOrdering = (typeof purchaseOrderingEnum.enumValues)[number];
export const PurchaseOrderingValues = {
  ORDER_REQUIRED: 'ORDER_REQUIRED',
  RECEIPT_WITHOUT_ORDER_ALLOWED: 'RECEIPT_WITHOUT_ORDER_ALLOWED',
} as const satisfies Record<PurchaseOrdering, PurchaseOrdering>;

export const purchaseStatusEnum = commerceSchema.enum('purchase_status', ['OPEN', 'CLOSED', 'COMPLETED', 'CANCELLED']);
export type PurchaseStatus = (typeof purchaseStatusEnum.enumValues)[number];
export const PurchaseStatusValues = {
  OPEN: 'OPEN',
  CLOSED: 'CLOSED',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
} as const satisfies Record<PurchaseStatus, PurchaseStatus>;

export const purchaseApprovalStatusEnum = commerceSchema.enum('purchase_approval_status', [
  'DRAFT',
  'SUBMITTED',
  'REJECTED',
  'APPROVED',
]);
export type PurchaseApprovalStatus = (typeof purchaseApprovalStatusEnum.enumValues)[number];
export const PurchaseApprovalStatusValues = {
  DRAFT: 'DRAFT',
  SUBMITTED: 'SUBMITTED',
  REJECTED: 'REJECTED',
  APPROVED: 'APPROVED',
} as const satisfies Record<PurchaseApprovalStatus, PurchaseApprovalStatus>;

export const activityActorTypeEnum = commerceSchema.enum('activity_actor_type', ACTIVITY_ACTOR_TYPES);

export const activityPlatformEnum = commerceSchema.enum('activity_platform', ACTIVITY_PLATFORMS);

export const activitySubjectTypeEnum = commerceSchema.enum('activity_subject_type', COMMERCE_ACTIVITY_SUBJECT_TYPES);

export const purchaseItemSourceEnum = commerceSchema.enum('purchase_item_source', ['MANUAL']);
export type PurchaseItemSource = (typeof purchaseItemSourceEnum.enumValues)[number];
export const PurchaseItemSourceValues = {
  MANUAL: 'MANUAL',
} as const satisfies Record<PurchaseItemSource, PurchaseItemSource>;

export const conversionStatusEnum = commerceSchema.enum('conversion_status', [
  'DRAFT',
  'IN_PROGRESS',
  'COMPLETED',
  'CANCELLED',
]);
export const ConversionStatusValues = {
  DRAFT: 'DRAFT' as const,
  IN_PROGRESS: 'IN_PROGRESS' as const,
  COMPLETED: 'COMPLETED' as const,
  CANCELLED: 'CANCELLED' as const,
};
export type ConversionStatus = (typeof conversionStatusEnum.enumValues)[number];

export const stockAdjustmentTypeEnum = commerceSchema.enum('stock_adjustment_type', [
  'WASTE',
  'DAMAGE',
  'THEFT',
  'EXPIRED',
  'CORRECTION',
  'OPENING_STOCK',
]);
export const StockAdjustmentTypeValues = {
  WASTE: 'WASTE' as const,
  DAMAGE: 'DAMAGE' as const,
  THEFT: 'THEFT' as const,
  EXPIRED: 'EXPIRED' as const,
  CORRECTION: 'CORRECTION' as const,
  OPENING_STOCK: 'OPENING_STOCK' as const,
};
export type StockAdjustmentType = (typeof stockAdjustmentTypeEnum.enumValues)[number];

export const stockAdjustmentStatusEnum = commerceSchema.enum('stock_adjustment_status', ['DRAFT', 'PUBLISHED']);
export const StockAdjustmentStatusValues = {
  DRAFT: 'DRAFT' as const,
  PUBLISHED: 'PUBLISHED' as const,
};
export type StockAdjustmentStatus = (typeof stockAdjustmentStatusEnum.enumValues)[number];

export const orderTypeEnum = commerceSchema.enum('order_type', ['DINE_IN', 'TAKEAWAY', 'DELIVERY', 'B2B']);
export const OrderTypeValues = {
  DINE_IN: 'DINE_IN' as const,
  TAKEAWAY: 'TAKEAWAY' as const,
  DELIVERY: 'DELIVERY' as const,
  B2B: 'B2B' as const,
};
export type OrderType = (typeof orderTypeEnum.enumValues)[number];

// How an item's conversion is sized: the same for every batch, or measured batch by batch — what its pieces weigh
// (a wheel of cheese), or how much of something it contains (the fat in milk)
export const uomSizeKindEnum = commerceSchema.enum('uom_size_kind', ['FIXED', 'PIECES_BY_BATCH', 'CONTENT_BY_BATCH']);
export const UomSizeKindValues = {
  FIXED: 'FIXED' as const,
  PIECES_BY_BATCH: 'PIECES_BY_BATCH' as const,
  CONTENT_BY_BATCH: 'CONTENT_BY_BATCH' as const,
};
export type UomSizeKind = (typeof uomSizeKindEnum.enumValues)[number];

// What a cost recorded on stock is for: the goods themselves, freight, insurance or customs agreed before the order
// (planned delivery costs), or a charge an invoice added that the order did not expect (an unplanned delivery cost)
export const costCategoryEnum = commerceSchema.enum('cost_category', [
  'ITEM',
  'FREIGHT',
  'INSURANCE',
  'CUSTOMS',
  'UNPLANNED_DELIVERY_COST',
]);
export const CostCategoryValues = {
  ITEM: 'ITEM' as const,
  FREIGHT: 'FREIGHT' as const,
  INSURANCE: 'INSURANCE' as const,
  CUSTOMS: 'CUSTOMS' as const,
  UNPLANNED_DELIVERY_COST: 'UNPLANNED_DELIVERY_COST' as const,
};
export type CostCategory = (typeof costCategoryEnum.enumValues)[number];

export const deliveryCostCalculationEnum = commerceSchema.enum('delivery_cost_calculation', [
  'FIXED',
  'PER_QUANTITY',
  'PERCENT',
  'PER_GROSS_WEIGHT',
  'PER_NET_WEIGHT',
  'PER_VOLUME',
]);
export type DeliveryCostCalculation = (typeof deliveryCostCalculationEnum.enumValues)[number];
export const DeliveryCostCalculationValues = {
  FIXED: 'FIXED',
  PER_QUANTITY: 'PER_QUANTITY',
  PERCENT: 'PERCENT',
  PER_GROSS_WEIGHT: 'PER_GROSS_WEIGHT',
  PER_NET_WEIGHT: 'PER_NET_WEIGHT',
  PER_VOLUME: 'PER_VOLUME',
} as const satisfies Record<DeliveryCostCalculation, DeliveryCostCalculation>;

export const costSourceTypeEnum = commerceSchema.enum('cost_source_type', [
  'GOODS_RECEIPT',
  'STOCK_ADJUSTMENT',
  'STOCK_TRANSFER',
  'MANUAL_ADJUSTMENT',
  'SUPPLIER_BILLING',
  'OUTBOUND_DELIVERY',
  'IMPORT_CONSIGNMENT',
]);
export type CostSourceType = (typeof costSourceTypeEnum.enumValues)[number];
export const CostSourceTypeValues = {
  GOODS_RECEIPT: 'GOODS_RECEIPT',
  STOCK_ADJUSTMENT: 'STOCK_ADJUSTMENT',
  STOCK_TRANSFER: 'STOCK_TRANSFER',
  MANUAL_ADJUSTMENT: 'MANUAL_ADJUSTMENT',
  SUPPLIER_BILLING: 'SUPPLIER_BILLING',
  OUTBOUND_DELIVERY: 'OUTBOUND_DELIVERY',
  IMPORT_CONSIGNMENT: 'IMPORT_CONSIGNMENT',
} as const satisfies Record<CostSourceType, CostSourceType>;

export const costDistributionMethodEnum = commerceSchema.enum('cost_distribution_method', [
  'BY_VALUE',
  'BY_QUANTITY',
  'EQUAL',
]);
export type CostDistributionMethod = (typeof costDistributionMethodEnum.enumValues)[number];
export const CostDistributionMethodValues = {
  BY_VALUE: 'BY_VALUE',
  BY_QUANTITY: 'BY_QUANTITY',
  EQUAL: 'EQUAL',
} as const satisfies Record<CostDistributionMethod, CostDistributionMethod>;

export const taxAuthorityLevelEnum = commerceSchema.enum('tax_authority_level', [
  'FEDERAL',
  'STATE',
  'COUNTY',
  'CITY',
  'SPECIAL',
]);
export const TaxAuthorityLevelValues = {
  FEDERAL: 'FEDERAL' as const,
  STATE: 'STATE' as const,
  COUNTY: 'COUNTY' as const,
  CITY: 'CITY' as const,
  SPECIAL: 'SPECIAL' as const,
};
export type TaxAuthorityLevel = (typeof taxAuthorityLevelEnum.enumValues)[number];

export const partyTypeEnum = commerceSchema.enum('party_type', ['PERSON', 'COMPANY']);
export const PartyTypeValues = {
  PERSON: 'PERSON' as const,
  COMPANY: 'COMPANY' as const,
};
export type PartyType = (typeof partyTypeEnum.enumValues)[number];

export const govtIdTypeEnum = commerceSchema.enum('govt_id_type', [
  'PAN',
  'AADHAAR',
  'PASSPORT',
  'DRIVING_LICENSE',
  'VOTER_ID',
  'CIVIL_ID',
  'NATIONAL_ID',
]);
export type GovtIdType = (typeof govtIdTypeEnum.enumValues)[number];

export const taxRegistrationSchemeEnum = commerceSchema.enum('tax_registration_scheme', [
  'REGULAR',
  'COMPOSITION',
  'SEZ',
]);
export type TaxRegistrationScheme = (typeof taxRegistrationSchemeEnum.enumValues)[number];

export const partyBankAccountHolderTypeEnum = commerceSchema.enum('party_bank_account_holder_type', [
  'PAYOUT_ACCOUNT',
  'PAYOUT_CHANNEL',
]);
export type PartyBankAccountHolderType = (typeof partyBankAccountHolderTypeEnum.enumValues)[number];
export const PartyBankAccountHolderTypeValues = {
  PAYOUT_ACCOUNT: 'PAYOUT_ACCOUNT',
  PAYOUT_CHANNEL: 'PAYOUT_CHANNEL',
} as const satisfies Record<PartyBankAccountHolderType, PartyBankAccountHolderType>;
export const TaxRegistrationSchemeValues = {
  REGULAR: 'REGULAR',
  COMPOSITION: 'COMPOSITION',
  SEZ: 'SEZ',
} as const satisfies Record<TaxRegistrationScheme, TaxRegistrationScheme>;

export const taxTreatmentEnum = commerceSchema.enum('tax_treatment', [
  'TAXABLE',
  'ZERO_RATED',
  'EXEMPT',
  'OUT_OF_SCOPE',
]);
export type TaxTreatment = (typeof taxTreatmentEnum.enumValues)[number];
export const TaxTreatmentValues = {
  TAXABLE: 'TAXABLE',
  ZERO_RATED: 'ZERO_RATED',
  EXEMPT: 'EXEMPT',
  OUT_OF_SCOPE: 'OUT_OF_SCOPE',
} as const satisfies Record<TaxTreatment, TaxTreatment>;

export const customerBillingDocumentTypeEnum = commerceSchema.enum('customer_billing_document_type', [
  'INVOICE',
  'CREDIT_NOTE',
]);
export type CustomerBillingDocumentType = (typeof customerBillingDocumentTypeEnum.enumValues)[number];
export const CustomerBillingDocumentTypeValues = {
  INVOICE: 'INVOICE',
  CREDIT_NOTE: 'CREDIT_NOTE',
} as const satisfies Record<CustomerBillingDocumentType, CustomerBillingDocumentType>;

export const customerBillingLineTypeEnum = commerceSchema.enum('customer_billing_line_type', ['ITEM', 'CHARGE']);
export type CustomerBillingLineType = (typeof customerBillingLineTypeEnum.enumValues)[number];
export const CustomerBillingLineTypeValues = {
  ITEM: 'ITEM',
  CHARGE: 'CHARGE',
} as const satisfies Record<CustomerBillingLineType, CustomerBillingLineType>;

export const customerBillingPaymentStatusEnum = commerceSchema.enum('customer_billing_payment_status', [
  'UNPAID',
  'PARTIAL',
  'PAID',
]);
export type CustomerBillingPaymentStatus = (typeof customerBillingPaymentStatusEnum.enumValues)[number];
export const CustomerBillingPaymentStatusValues = {
  UNPAID: 'UNPAID',
  PARTIAL: 'PARTIAL',
  PAID: 'PAID',
} as const satisfies Record<CustomerBillingPaymentStatus, CustomerBillingPaymentStatus>;

export const settlementMethodEnum = commerceSchema.enum('settlement_method', ['BANK_TRANSFER', 'NETTING']);
export type SettlementMethod = (typeof settlementMethodEnum.enumValues)[number];
export const SettlementMethodValues = {
  BANK_TRANSFER: 'BANK_TRANSFER',
  NETTING: 'NETTING',
} as const satisfies Record<SettlementMethod, SettlementMethod>;

export const taxJurisdictionCheckEnum = commerceSchema.enum('tax_jurisdiction_check', ['SAME', 'DIFFERENT']);
export type TaxJurisdictionCheck = (typeof taxJurisdictionCheckEnum.enumValues)[number];
export const TaxJurisdictionCheckValues = {
  SAME: 'SAME',
  DIFFERENT: 'DIFFERENT',
} as const satisfies Record<TaxJurisdictionCheck, TaxJurisdictionCheck>;

export const taxCalculationEnum = commerceSchema.enum('tax_calculation', ['PERCENT', 'AMOUNT_PER_MEASURE']);
export type TaxCalculation = (typeof taxCalculationEnum.enumValues)[number];
export const TaxCalculationValues = {
  PERCENT: 'PERCENT',
  AMOUNT_PER_MEASURE: 'AMOUNT_PER_MEASURE',
} as const satisfies Record<TaxCalculation, TaxCalculation>;

export const taxMeasureEnum = commerceSchema.enum('tax_measure', ['UNIT', 'LITRE', 'PURE_ALCOHOL_LITRE', 'KG']);
export type TaxMeasure = (typeof taxMeasureEnum.enumValues)[number];
export const TaxMeasureValues = {
  UNIT: 'UNIT',
  LITRE: 'LITRE',
  PURE_ALCOHOL_LITRE: 'PURE_ALCOHOL_LITRE',
  KG: 'KG',
} as const satisfies Record<TaxMeasure, TaxMeasure>;

export const taxBaseEnum = commerceSchema.enum('tax_base', ['PRICE', 'PRICE_PLUS_PREVIOUS', 'MRP']);
export type TaxBase = (typeof taxBaseEnum.enumValues)[number];
export const TaxBaseValues = {
  PRICE: 'PRICE',
  PRICE_PLUS_PREVIOUS: 'PRICE_PLUS_PREVIOUS',
  MRP: 'MRP',
} as const satisfies Record<TaxBase, TaxBase>;

export const taxJurisdictionLevelEnum = commerceSchema.enum('tax_jurisdiction_level', [
  'STATE',
  'COUNTY',
  'CITY',
  'DISTRICT',
]);
export const TaxJurisdictionLevelValues = {
  STATE: 'STATE' as const,
  COUNTY: 'COUNTY' as const,
  CITY: 'CITY' as const,
  DISTRICT: 'DISTRICT' as const,
};
export type TaxJurisdictionLevel = (typeof taxJurisdictionLevelEnum.enumValues)[number];

export const partyLicenseTypeEnum = commerceSchema.enum('party_license_type', ['DRUG', 'EXCISE', 'FSSAI', 'OTHER']);
export const PartyLicenseTypeValues = {
  DRUG: 'DRUG' as const,
  EXCISE: 'EXCISE' as const,
  FSSAI: 'FSSAI' as const,
  OTHER: 'OTHER' as const,
};
export type PartyLicenseType = (typeof partyLicenseTypeEnum.enumValues)[number];

// Where a purchase line's unit price came from: the supplier's price in force, what the site last ordered the item at,
// a quotation line, a price entered by hand, or — from one of our sites — the catalog its company sells from
export const linePriceSourceEnum = commerceSchema.enum('line_price_source', [
  'PRICE_LIST',
  'LAST_ORDER',
  'QUOTATION',
  'MANUAL',
  'CATALOG',
]);
export const LinePriceSourceValues = {
  PRICE_LIST: 'PRICE_LIST' as const,
  LAST_ORDER: 'LAST_ORDER' as const,
  QUOTATION: 'QUOTATION' as const,
  MANUAL: 'MANUAL' as const,
  CATALOG: 'CATALOG' as const,
};
export type LinePriceSource = (typeof linePriceSourceEnum.enumValues)[number];

export const supplierPriceSourceEnum = commerceSchema.enum('supplier_price_source', [
  'QUOTATION',
  'MANUAL',
  'PURCHASE_ORDER',
]);
export const SupplierPriceSourceValues = {
  QUOTATION: 'QUOTATION' as const,
  MANUAL: 'MANUAL' as const,
  PURCHASE_ORDER: 'PURCHASE_ORDER' as const,
};
export type SupplierPriceSource = (typeof supplierPriceSourceEnum.enumValues)[number];

export const partyFunctionTypeEnum = commerceSchema.enum('party_function_type', [
  'REGISTERED',
  'BILLING',
  'SHIPPING',
  'ACCOUNTS',
  'LOGISTICS',
  'ESCALATION',
]);
export const PartyFunctionTypeValues = {
  REGISTERED: 'REGISTERED' as const,
  BILLING: 'BILLING' as const,
  SHIPPING: 'SHIPPING' as const,
  ACCOUNTS: 'ACCOUNTS' as const,
  LOGISTICS: 'LOGISTICS' as const,
  ESCALATION: 'ESCALATION' as const,
};
export type PartyFunctionType = (typeof partyFunctionTypeEnum.enumValues)[number];

export const partyCommunicationChannelEnum = commerceSchema.enum('party_communication_channel', [
  'EMAIL',
  'PHONE',
  'WEB_APP',
]);
export const PartyCommunicationChannelValues = {
  EMAIL: 'EMAIL' as const,
  PHONE: 'PHONE' as const,
  WEB_APP: 'WEB_APP' as const,
};
export type PartyCommunicationChannel = (typeof partyCommunicationChannelEnum.enumValues)[number];

export const CONTACTABLE_CHANNELS = [
  PartyCommunicationChannelValues.EMAIL,
  PartyCommunicationChannelValues.PHONE,
] as const;

export const messagingAppEnum = commerceSchema.enum('messaging_app', [
  'WHATSAPP',
  'TELEGRAM',
  'SIGNAL',
  'IMO',
  'VIBER',
  'WECHAT',
]);
export const MessagingAppValues = {
  WHATSAPP: 'WHATSAPP' as const,
  TELEGRAM: 'TELEGRAM' as const,
  SIGNAL: 'SIGNAL' as const,
  IMO: 'IMO' as const,
  VIBER: 'VIBER' as const,
  WECHAT: 'WECHAT' as const,
};
export type MessagingApp = (typeof messagingAppEnum.enumValues)[number];

export const socialPlatformEnum = commerceSchema.enum('social_platform', [
  'INSTAGRAM',
  'FACEBOOK',
  'LINKEDIN',
  'X',
  'YOUTUBE',
  'TIKTOK',
  'WEBSITE',
]);
export const SocialPlatformValues = {
  INSTAGRAM: 'INSTAGRAM' as const,
  FACEBOOK: 'FACEBOOK' as const,
  LINKEDIN: 'LINKEDIN' as const,
  X: 'X' as const,
  YOUTUBE: 'YOUTUBE' as const,
  TIKTOK: 'TIKTOK' as const,
  WEBSITE: 'WEBSITE' as const,
};
export type SocialPlatform = (typeof socialPlatformEnum.enumValues)[number];

export const paymentTermBaselineEnum = commerceSchema.enum('payment_term_baseline', [
  'INVOICE_DATE',
  'GOODS_RECEIPT_DATE',
  'END_OF_MONTH',
]);
export const PaymentTermBaselineValues = {
  INVOICE_DATE: 'INVOICE_DATE' as const,
  GOODS_RECEIPT_DATE: 'GOODS_RECEIPT_DATE' as const,
  END_OF_MONTH: 'END_OF_MONTH' as const,
};
export type PaymentTermBaseline = (typeof paymentTermBaselineEnum.enumValues)[number];

export const siteItemStatusEnum = commerceSchema.enum('site_item_status', ['ACTIVE', 'BLOCKED']);
export type SiteItemStatus = (typeof siteItemStatusEnum.enumValues)[number];
export const SiteItemStatusValues = {
  ACTIVE: 'ACTIVE',
  BLOCKED: 'BLOCKED',
} as const satisfies Record<SiteItemStatus, SiteItemStatus>;

export const replenishmentMethodEnum = commerceSchema.enum('replenishment_method', ['MANUAL', 'REORDER_POINT']);
export type ReplenishmentMethod = (typeof replenishmentMethodEnum.enumValues)[number];
export const ReplenishmentMethodValues = {
  MANUAL: 'MANUAL',
  REORDER_POINT: 'REORDER_POINT',
} as const satisfies Record<ReplenishmentMethod, ReplenishmentMethod>;

export const supplierQuotationPostingChangeKindEnum = commerceSchema.enum('supplier_quotation_posting_change_kind', [
  'SUPPLIER_ITEM_CREATED',
  'SUPPLIER_ITEM_CODE_SET',
  'MRP_CREATED',
  'PRICE_SET',
]);
export type SupplierQuotationPostingChangeKind = (typeof supplierQuotationPostingChangeKindEnum.enumValues)[number];
export const SupplierQuotationPostingChangeKindValues = {
  SUPPLIER_ITEM_CREATED: 'SUPPLIER_ITEM_CREATED',
  SUPPLIER_ITEM_CODE_SET: 'SUPPLIER_ITEM_CODE_SET',
  MRP_CREATED: 'MRP_CREATED',
  PRICE_SET: 'PRICE_SET',
} as const satisfies Record<SupplierQuotationPostingChangeKind, SupplierQuotationPostingChangeKind>;

export const sourcingRuleEnum = commerceSchema.enum('sourcing_rule', ['ALLOWED', 'BLOCKED']);
export type SourcingRule = (typeof sourcingRuleEnum.enumValues)[number];
export const SourcingRuleValues = {
  ALLOWED: 'ALLOWED',
  BLOCKED: 'BLOCKED',
} as const satisfies Record<SourcingRule, SourcingRule>;

export const priceElementKindEnum = commerceSchema.enum('price_element_kind', [
  'PRICE',
  'DISCOUNT',
  'SURCHARGE',
  'TAX',
]);
export type PriceElementKind = (typeof priceElementKindEnum.enumValues)[number];
export const PriceElementKindValues = {
  PRICE: 'PRICE',
  DISCOUNT: 'DISCOUNT',
  SURCHARGE: 'SURCHARGE',
  TAX: 'TAX',
} as const satisfies Record<PriceElementKind, PriceElementKind>;

export const priceElementSourceEnum = commerceSchema.enum('price_element_source', [
  'RECORD',
  'MRP',
  'COST',
  'TAX_RULES',
]);
export type PriceElementSource = (typeof priceElementSourceEnum.enumValues)[number];
export const PriceElementSourceValues = {
  RECORD: 'RECORD',
  MRP: 'MRP',
  COST: 'COST',
  TAX_RULES: 'TAX_RULES',
} as const satisfies Record<PriceElementSource, PriceElementSource>;

export const priceCalculationEnum = commerceSchema.enum('price_calculation', [
  'PERCENT',
  'AMOUNT_PER_UNIT',
  'FIXED_AMOUNT',
  'PERCENT_INCLUDED',
  'AMOUNT_PER_GROSS_WEIGHT',
  'AMOUNT_PER_NET_WEIGHT',
  'AMOUNT_PER_VOLUME',
]);
export type PriceCalculation = (typeof priceCalculationEnum.enumValues)[number];
export const PriceCalculationValues = {
  PERCENT: 'PERCENT',
  AMOUNT_PER_UNIT: 'AMOUNT_PER_UNIT',
  FIXED_AMOUNT: 'FIXED_AMOUNT',
  PERCENT_INCLUDED: 'PERCENT_INCLUDED',
  AMOUNT_PER_GROSS_WEIGHT: 'AMOUNT_PER_GROSS_WEIGHT',
  AMOUNT_PER_NET_WEIGHT: 'AMOUNT_PER_NET_WEIGHT',
  AMOUNT_PER_VOLUME: 'AMOUNT_PER_VOLUME',
} as const satisfies Record<PriceCalculation, PriceCalculation>;

// What a price record can be keyed by. A search step and a record each name a set of these, kept in this order
export const priceKeyFieldEnum = commerceSchema.enum('price_key_field', [
  'CUSTOMER',
  'SITE',
  'PRICE_LIST',
  'ITEM',
  'CATEGORY',
  'ITEM_TAX_CLASS',
]);
export type PriceKeyField = (typeof priceKeyFieldEnum.enumValues)[number];
export const PriceKeyFieldValues = {
  CUSTOMER: 'CUSTOMER',
  SITE: 'SITE',
  PRICE_LIST: 'PRICE_LIST',
  ITEM: 'ITEM',
  CATEGORY: 'CATEGORY',
  ITEM_TAX_CLASS: 'ITEM_TAX_CLASS',
} as const satisfies Record<PriceKeyField, PriceKeyField>;
export const PRICE_KEY_FIELD_ORDER: readonly PriceKeyField[] = priceKeyFieldEnum.enumValues;

export const pricingSchemeStepKindEnum = commerceSchema.enum('pricing_scheme_step_kind', ['ELEMENT', 'SUBTOTAL']);
export type PricingSchemeStepKind = (typeof pricingSchemeStepKindEnum.enumValues)[number];
export const PricingSchemeStepKindValues = {
  ELEMENT: 'ELEMENT',
  SUBTOTAL: 'SUBTOTAL',
} as const satisfies Record<PricingSchemeStepKind, PricingSchemeStepKind>;

export const priceScaleBasisEnum = commerceSchema.enum('price_scale_basis', [
  'NONE',
  'QUANTITY',
  'VALUE',
  'GROSS_WEIGHT',
  'NET_WEIGHT',
  'VOLUME',
]);
export type PriceScaleBasis = (typeof priceScaleBasisEnum.enumValues)[number];
export const PriceScaleBasisValues = {
  NONE: 'NONE',
  QUANTITY: 'QUANTITY',
  VALUE: 'VALUE',
  GROSS_WEIGHT: 'GROSS_WEIGHT',
  NET_WEIGHT: 'NET_WEIGHT',
  VOLUME: 'VOLUME',
} as const satisfies Record<PriceScaleBasis, PriceScaleBasis>;

export const priceScaleTypeEnum = commerceSchema.enum('price_scale_type', ['FROM', 'TO', 'GRADUATED']);
export type PriceScaleType = (typeof priceScaleTypeEnum.enumValues)[number];
export const PriceScaleTypeValues = {
  FROM: 'FROM',
  TO: 'TO',
  GRADUATED: 'GRADUATED',
} as const satisfies Record<PriceScaleType, PriceScaleType>;

export const priceExclusionProcedureEnum = commerceSchema.enum('price_exclusion_procedure', [
  'BEST_WITHIN_ELEMENT',
  'LEAST_WITHIN_ELEMENT',
  'BEST_BETWEEN_ELEMENTS',
  'LEAST_BETWEEN_ELEMENTS',
  'BEST_BETWEEN_GROUPS',
  'LEAST_BETWEEN_GROUPS',
  'EXCLUSIVE',
]);
export type PriceExclusionProcedure = (typeof priceExclusionProcedureEnum.enumValues)[number];
export const PriceExclusionProcedureValues = {
  BEST_WITHIN_ELEMENT: 'BEST_WITHIN_ELEMENT',
  LEAST_WITHIN_ELEMENT: 'LEAST_WITHIN_ELEMENT',
  BEST_BETWEEN_ELEMENTS: 'BEST_BETWEEN_ELEMENTS',
  LEAST_BETWEEN_ELEMENTS: 'LEAST_BETWEEN_ELEMENTS',
  BEST_BETWEEN_GROUPS: 'BEST_BETWEEN_GROUPS',
  LEAST_BETWEEN_GROUPS: 'LEAST_BETWEEN_GROUPS',
  EXCLUSIVE: 'EXCLUSIVE',
} as const satisfies Record<PriceExclusionProcedure, PriceExclusionProcedure>;

// The procedures that set a second exclusion group against the first
export const TWO_GROUP_EXCLUSION_PROCEDURES: readonly PriceExclusionProcedure[] = [
  PriceExclusionProcedureValues.BEST_BETWEEN_GROUPS,
  PriceExclusionProcedureValues.LEAST_BETWEEN_GROUPS,
  PriceExclusionProcedureValues.EXCLUSIVE,
];

export const priceControlEnum = commerceSchema.enum('price_control', ['STANDARD', 'MOVING_AVERAGE']);
export type PriceControl = (typeof priceControlEnum.enumValues)[number];
export const PriceControlValues = {
  STANDARD: 'STANDARD',
  MOVING_AVERAGE: 'MOVING_AVERAGE',
} as const satisfies Record<PriceControl, PriceControl>;

export const valuationChangeKindEnum = commerceSchema.enum('valuation_change_kind', [
  'RECEIPT',
  'INVOICE_DIFFERENCE',
  'MANUAL',
  'MIGRATION',
  'ISSUE',
  'RETURN',
]);
export type ValuationChangeKind = (typeof valuationChangeKindEnum.enumValues)[number];
export const ValuationChangeKindValues = {
  RECEIPT: 'RECEIPT',
  INVOICE_DIFFERENCE: 'INVOICE_DIFFERENCE',
  MANUAL: 'MANUAL',
  MIGRATION: 'MIGRATION',
  ISSUE: 'ISSUE',
  RETURN: 'RETURN',
} as const satisfies Record<ValuationChangeKind, ValuationChangeKind>;

// How a period-end run values the stock on hand: from the latest receipts back (first in, first out), or at the lower
// of its valuation price and the price it was last received at
export const valuationRunMethodEnum = commerceSchema.enum('valuation_run_method', ['FIFO', 'LOWEST_VALUE']);
export type ValuationRunMethod = (typeof valuationRunMethodEnum.enumValues)[number];
export const ValuationRunMethodValues = {
  FIFO: 'FIFO',
  LOWEST_VALUE: 'LOWEST_VALUE',
} as const satisfies Record<ValuationRunMethod, ValuationRunMethod>;
// Whether tax is charged on what a customer buys: liable as anyone is, or exempt, so every tax worked out from the
// tax rules comes to nothing for them
export const customerTaxLiabilityEnum = commerceSchema.enum('customer_tax_liability', ['LIABLE', 'EXEMPT']);
export type CustomerTaxLiability = (typeof customerTaxLiabilityEnum.enumValues)[number];
export const CustomerTaxLiabilityValues = {
  LIABLE: 'LIABLE',
  EXEMPT: 'EXEMPT',
} as const satisfies Record<CustomerTaxLiability, CustomerTaxLiability>;

export const importChargeKindEnum = commerceSchema.enum('import_charge_kind', ['DUTY', 'IMPORT_TAX', 'FEE']);
export type ImportChargeKind = (typeof importChargeKindEnum.enumValues)[number];
export const ImportChargeKindValues = {
  DUTY: 'DUTY',
  IMPORT_TAX: 'IMPORT_TAX',
  FEE: 'FEE',
} as const satisfies Record<ImportChargeKind, ImportChargeKind>;

export const importTariffCalculationEnum = commerceSchema.enum('import_tariff_calculation', [
  'PERCENT',
  'PER_QUANTITY',
  'PERCENT_PLUS_PER_QUANTITY',
  'HIGHER_OF_BOTH',
  'LOWER_OF_BOTH',
]);
export type ImportTariffCalculation = (typeof importTariffCalculationEnum.enumValues)[number];
export const ImportTariffCalculationValues = {
  PERCENT: 'PERCENT',
  PER_QUANTITY: 'PER_QUANTITY',
  PERCENT_PLUS_PER_QUANTITY: 'PERCENT_PLUS_PER_QUANTITY',
  HIGHER_OF_BOTH: 'HIGHER_OF_BOTH',
  LOWER_OF_BOTH: 'LOWER_OF_BOTH',
} as const satisfies Record<ImportTariffCalculation, ImportTariffCalculation>;

export const importConsignmentStatusEnum = commerceSchema.enum('import_consignment_status', [
  'PLANNED',
  'IN_TRANSIT',
  'AT_CUSTOMS',
  'CLEARED',
]);
export type ImportConsignmentStatus = (typeof importConsignmentStatusEnum.enumValues)[number];
export const ImportConsignmentStatusValues = {
  PLANNED: 'PLANNED',
  IN_TRANSIT: 'IN_TRANSIT',
  AT_CUSTOMS: 'AT_CUSTOMS',
  CLEARED: 'CLEARED',
} as const satisfies Record<ImportConsignmentStatus, ImportConsignmentStatus>;

export const importDeliveryTermsEnum = commerceSchema.enum('import_delivery_terms', [
  'EXW',
  'FCA',
  'FAS',
  'FOB',
  'CFR',
  'CIF',
  'CPT',
  'CIP',
  'DAP',
  'DPU',
]);
export type ImportDeliveryTerms = (typeof importDeliveryTermsEnum.enumValues)[number];
export const ImportDeliveryTermsValues = {
  EXW: 'EXW',
  FCA: 'FCA',
  FAS: 'FAS',
  FOB: 'FOB',
  CFR: 'CFR',
  CIF: 'CIF',
  CPT: 'CPT',
  CIP: 'CIP',
  DAP: 'DAP',
  DPU: 'DPU',
} as const satisfies Record<ImportDeliveryTerms, ImportDeliveryTerms>;

export const customsDeclarationStatusEnum = commerceSchema.enum('customs_declaration_status', [
  'DRAFT',
  'POSTED',
  'SUPERSEDED',
]);
export type CustomsDeclarationStatus = (typeof customsDeclarationStatusEnum.enumValues)[number];
export const CustomsDeclarationStatusValues = {
  DRAFT: 'DRAFT',
  POSTED: 'POSTED',
  SUPERSEDED: 'SUPERSEDED',
} as const satisfies Record<CustomsDeclarationStatus, CustomsDeclarationStatus>;

export const customsDutyPayerEnum = commerceSchema.enum('customs_duty_payer', ['IMPORTER', 'AGENT']);
export type CustomsDutyPayer = (typeof customsDutyPayerEnum.enumValues)[number];
export const CustomsDutyPayerValues = {
  IMPORTER: 'IMPORTER',
  AGENT: 'AGENT',
} as const satisfies Record<CustomsDutyPayer, CustomsDutyPayer>;
