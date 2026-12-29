import type { BadgeProps } from '@vritti/quantum-ui/Badge';
import type { CurrencyCode, CurrencyValue } from '@vritti/quantum-ui/currency';
import Decimal from '@vritti/quantum-ui/decimal';
import type { DisplayQuantity } from '@vritti/quantum-ui/format';
import {
  entryDecimals,
  PRIMARY_UNIT_PLACEHOLDER,
  type QuantityUnit,
  quantityPlaceholder,
  unitSize,
} from '@vritti/quantum-ui/QuantityField';
import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z, zodCurrencyCode, zodCurrencyField, zodNumericField } from '@vritti/quantum-ui/zod';
import type { ContentPrice } from '@/schemas/batch-size';
import type { ExchangeRatio } from '@/utils/exchangeRatio';
import { paidQtyToCover } from '@/utils/freeQty';
import { isWholeMultiple, roundUpToMultiple } from '@/utils/orderMultiple';
import { exchangeRateField } from './exchange-rate';
import type { GoodsReceiptStatus } from './goods-receipts';
import type { InboundDeliverySource, InboundDeliveryStatus } from './inbound-deliveries';
import type { InventoryItemUnitData } from './inventory-item-uom-conversions';
import type { SiteStockData, SiteStockTableItemData } from './inventory-items';
import type { PurchaseWay } from './purchase-controls';
import {
  enforceSchemeRatio,
  type PurchaseOrderBillingStatus,
  type PurchaseOrderReceiptStatus,
  type PurchaseOrderStatus,
  poSchemeShape,
} from './purchase-orders';
import type { SiteItemStatus } from './site-items';
import type { SupplierBillingStatus } from './supplier-billing';
import type { SupplyingSite } from './suppliers';

export const PurchaseSummaryValues = {
  DRAFT: 'DRAFT',
  SUBMITTED: 'SUBMITTED',
  REJECTED: 'REJECTED',
  TO_SOURCE: 'TO_SOURCE',
  SOURCING: 'SOURCING',
  RELEASED: 'RELEASED',
  ORDERED: 'ORDERED',
  PARTIALLY_RECEIVED: 'PARTIALLY_RECEIVED',
  RECEIVED: 'RECEIVED',
} as const;
export type PurchaseSummary = (typeof PurchaseSummaryValues)[keyof typeof PurchaseSummaryValues];

export const PurchaseItemBucketValues = {
  NOT_ALLOCATED: 'NOT_ALLOCATED',
  NEEDS_QUOTATIONS: 'NEEDS_QUOTATIONS',
  ALLOCATED: 'ALLOCATED',
  READY: 'READY',
  ON_DRAFT: 'ON_DRAFT',
  ORDERED: 'ORDERED',
  IN_TRANSIT: 'IN_TRANSIT',
  RECEIVED: 'RECEIVED',
  INVOICED: 'INVOICED',
} as const;
export type PurchaseItemBucket = (typeof PurchaseItemBucketValues)[keyof typeof PurchaseItemBucketValues];

export const PurchaseStatusValues = {
  OPEN: 'OPEN',
  CLOSED: 'CLOSED',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
} as const;
export type PurchaseStatus = (typeof PurchaseStatusValues)[keyof typeof PurchaseStatusValues];

// Whether the purchasing organization has accepted what a site asked for, beside how far buying has got
export const PurchaseApprovalStatusValues = {
  DRAFT: 'DRAFT',
  SUBMITTED: 'SUBMITTED',
  REJECTED: 'REJECTED',
  APPROVED: 'APPROVED',
} as const;
export type PurchaseApprovalStatus = (typeof PurchaseApprovalStatusValues)[keyof typeof PurchaseApprovalStatusValues];

// The documents buying from a supplier goes through, in order
export const PurchaseFlowStepValues = {
  PURCHASE_ORDER: 'PURCHASE_ORDER',
  ORDER_CONFIRMATION: 'ORDER_CONFIRMATION',
  INBOUND_DELIVERY: 'INBOUND_DELIVERY',
  GOODS_RECEIPT: 'GOODS_RECEIPT',
  RECEIVE_WITH_INVOICE: 'RECEIVE_WITH_INVOICE',
  SUPPLIER_INVOICE: 'SUPPLIER_INVOICE',
  SELF_INVOICE: 'SELF_INVOICE',
} as const;
export type PurchaseFlowStep = (typeof PurchaseFlowStepValues)[keyof typeof PurchaseFlowStepValues];

// Where an allocation stands: the earliest stage it still has quantity in
export const PurchaseAllocationStateValues = {
  NOT_ALLOCATED: 'NOT_ALLOCATED',
  NOT_RELEASED: 'NOT_RELEASED',
  READY: 'READY',
  ON_DRAFT: 'ON_DRAFT',
  PENDING_APPROVAL: 'PENDING_APPROVAL',
  ORDERED: 'ORDERED',
  RECEIVED: 'RECEIVED',
  INVOICED: 'INVOICED',
} as const;
export type PurchaseAllocationState =
  (typeof PurchaseAllocationStateValues)[keyof typeof PurchaseAllocationStateValues];

export const PurchaseItemSourceValues = {
  MANUAL: 'MANUAL',
} as const;
export type PurchaseItemSource = (typeof PurchaseItemSourceValues)[keyof typeof PurchaseItemSourceValues];

export const PurchaseActionValues = {
  CHANGE_NOTES: 'CHANGE_NOTES',
  ENABLE_QUOTATIONS: 'ENABLE_QUOTATIONS',
  DISABLE_QUOTATIONS: 'DISABLE_QUOTATIONS',
  CHANGE_MIN_QUOTATIONS: 'CHANGE_MIN_QUOTATIONS',
  EDIT_ITEMS: 'EDIT_ITEMS',
  REQUEST_QUOTATION: 'REQUEST_QUOTATION',
  EDIT_ALLOCATIONS: 'EDIT_ALLOCATIONS',
  RELEASE_ITEMS: 'RELEASE_ITEMS',
  CLOSE: 'CLOSE',
  CANCEL: 'CANCEL',
  DELETE: 'DELETE',
  SUBMIT: 'SUBMIT',
  WITHDRAW: 'WITHDRAW',
  APPROVE: 'APPROVE',
  REJECT: 'REJECT',
} as const;
export type PurchaseAction = (typeof PurchaseActionValues)[keyof typeof PurchaseActionValues];

type BadgeVariant = BadgeProps['variant'];

export const purchaseSummaryConfig: Record<PurchaseSummary, { label: string; variant: BadgeVariant }> = {
  DRAFT: { label: 'Draft', variant: 'outline' },
  SUBMITTED: { label: 'Submitted', variant: 'warning' },
  REJECTED: { label: 'Rejected', variant: 'destructive' },
  TO_SOURCE: { label: 'To source', variant: 'outline' },
  SOURCING: { label: 'Sourcing', variant: 'secondary' },
  RELEASED: { label: 'Released', variant: 'secondary' },
  ORDERED: { label: 'Ordered', variant: 'info' },
  PARTIALLY_RECEIVED: { label: 'Partially received', variant: 'info' },
  RECEIVED: { label: 'Received', variant: 'success' },
};

export const purchaseItemBucketConfig: Record<PurchaseItemBucket, { label: string }> = {
  NOT_ALLOCATED: { label: 'Not allocated' },
  NEEDS_QUOTATIONS: { label: 'Needs quotations' },
  ALLOCATED: { label: 'Allocated, not released' },
  READY: { label: 'Released, to order' },
  ON_DRAFT: { label: 'On a draft PO' },
  ORDERED: { label: 'Ordered' },
  IN_TRANSIT: { label: 'In transit' },
  RECEIVED: { label: 'Received, not invoiced' },
  INVOICED: { label: 'Fully invoiced' },
};

export const purchaseStatusConfig: Record<PurchaseStatus, { label: string; variant: BadgeVariant }> = {
  OPEN: { label: 'Open', variant: 'outline' },
  CLOSED: { label: 'Closed', variant: 'info' },
  COMPLETED: { label: 'Completed', variant: 'success' },
  CANCELLED: { label: 'Cancelled', variant: 'destructive' },
};

export const purchaseApprovalStatusConfig: Record<PurchaseApprovalStatus, { label: string; variant: BadgeVariant }> = {
  DRAFT: { label: 'Draft', variant: 'secondary' },
  SUBMITTED: { label: 'Submitted', variant: 'info' },
  REJECTED: { label: 'Rejected', variant: 'destructive' },
  APPROVED: { label: 'Approved', variant: 'success' },
};

// The status filter: where an open or closed purchase stands, then the processing statuses that end it
export const purchaseStatusFilterOptions = [
  ...Object.values(PurchaseSummaryValues).map((value) => ({ value, label: purchaseSummaryConfig[value].label })),
  ...[PurchaseStatusValues.COMPLETED, PurchaseStatusValues.CANCELLED].map((value) => ({
    value,
    label: purchaseStatusConfig[value].label,
  })),
];

export const purchaseApprovalStatusOptions = Object.values(PurchaseApprovalStatusValues).map((value) => ({
  value,
  label: purchaseApprovalStatusConfig[value].label,
}));

export const purchaseFlowStepConfig: Record<PurchaseFlowStep, { label: string }> = {
  PURCHASE_ORDER: { label: 'Purchase Order' },
  ORDER_CONFIRMATION: { label: 'Order Confirmation' },
  INBOUND_DELIVERY: { label: 'Inbound Delivery' },
  GOODS_RECEIPT: { label: 'Goods Receipt' },
  RECEIVE_WITH_INVOICE: { label: 'Receive with Invoice' },
  SUPPLIER_INVOICE: { label: 'Supplier Invoice' },
  SELF_INVOICE: { label: 'Self-Invoice' },
};

export const purchaseAllocationStateConfig: Record<PurchaseAllocationState, { label: string; variant: BadgeVariant }> =
  {
    NOT_ALLOCATED: { label: 'Not allocated', variant: 'outline' },
    NOT_RELEASED: { label: 'Not released', variant: 'outline' },
    READY: { label: 'Ready', variant: 'secondary' },
    ON_DRAFT: { label: 'On draft', variant: 'info' },
    PENDING_APPROVAL: { label: 'Pending approval', variant: 'warning' },
    ORDERED: { label: 'Ordered', variant: 'info' },
    RECEIVED: { label: 'Received', variant: 'success' },
    INVOICED: { label: 'Invoiced', variant: 'success' },
  };

export const purchaseItemSourceConfig: Record<PurchaseItemSource, { label: string }> = {
  MANUAL: { label: 'Manual' },
};

export interface PurchaseProgressSegments {
  invoiced: number;
  received: number;
  inTransit: number;
  ordered: number;
  allocated: number;
  unallocated: number;
}

export interface PurchaseProgress {
  itemCount: number;
  segments: PurchaseProgressSegments;
}

export interface PurchaseBlockers {
  enableQuotations: string | null;
  submit: string | null;
  withdraw: string | null;
  approve: string | null;
  reject: string | null;
  release: string | null;
  close: string | null;
  cancel: string | null;
  delete: string | null;
}

// Who owns a purchase: its site (raised by the site or handed to it), or the purchasing organization itself
export const PurchaseOwnerScopeValues = {
  SITE: 'SITE',
  PURCHASING_ORG: 'PURCHASING_ORG',
} as const;

interface PurchaseOwnerFields {
  id: string;
  name: string;
  code: string;
}

export type PurchaseSiteOwner = PurchaseOwnerFields & { scope: typeof PurchaseOwnerScopeValues.SITE };

// A purchasing group (a buyer desk of the purchasing organization) by name
export interface PurchaseGroupRef {
  id: string;
  name: string;
  code: string;
}

export type PurchaseOwner =
  | PurchaseSiteOwner
  | (PurchaseOwnerFields & { scope: typeof PurchaseOwnerScopeValues.PURCHASING_ORG });

export interface PurchaseTableRow {
  id: string;
  purchaseNumber: string;
  status: PurchaseStatus;
  approvalStatus: PurchaseApprovalStatus;
  owner: PurchaseOwner;
  summary: PurchaseSummary | null;
  // The purchasing groups its items are bought by, each once, by name
  purchasingGroups: PurchaseGroupRef[];
  itemCount: number;
  progress: PurchaseProgress;
  createdAt: string;
}

export type PurchasesTableResponse = TableResponse<PurchaseTableRow>;

// What creating a purchase returns: enough to open it
export interface CreatedPurchase {
  id: string;
  purchaseNumber: string;
}

// What adding an item or an allocation returns
export interface CreatedPurchaseRecord {
  id: string;
}

export interface PurchaseData {
  id: string;
  purchaseNumber: string;
  status: PurchaseStatus;
  approvalStatus: PurchaseApprovalStatus;
  // Why the purchasing organization sent it back, while it is rejected
  rejectionReason: string | null;
  purchasingOrganizationId: string;
  owner: PurchaseOwner;
  // The desk that owns the purchase and the default for its items; null for none
  quotationsRequired: boolean;
  minQuotations: number;
  notes: string | null;
  receivingClosedAt: string | null;
  closeReason: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PurchaseItem {
  id: string;
  inventoryItemId: string;
  siteId: string;
  purchasingGroupId: string;
  isCallersGroup: boolean;
  inventoryItemName: string;
  inventoryItemCode: string;
  primaryUomSymbol: string;
  primaryQty: number;
  allocatedPrimaryQty: number;
  source: PurchaseItemSource;
  sourceId: string | null;
  neededBy: string | null;
  defaultOrderDate: string | null;
  notes: string | null;
  // What its released allocations cover; releasedAt is set once they cover it all and none is left to release
  releasedPrimaryQty: number;
  releasedAt: string | null;
  releasedBy: string | null;
}

// Where a purchase line's unit price came from: the supplier's price in force, what the site last ordered the item at,
// a quotation line, a price entered by hand, or — from one of our sites — the catalog its company sells from
export const LinePriceSourceValues = {
  PRICE_LIST: 'PRICE_LIST',
  LAST_ORDER: 'LAST_ORDER',
  QUOTATION: 'QUOTATION',
  MANUAL: 'MANUAL',
  CATALOG: 'CATALOG',
} as const;
export type LinePriceSource = (typeof LinePriceSourceValues)[keyof typeof LinePriceSourceValues];

export const LINE_PRICE_SOURCE_LABEL: Record<LinePriceSource, string> = {
  PRICE_LIST: 'Price list',
  LAST_ORDER: 'Last order',
  QUOTATION: 'Quotation',
  MANUAL: 'Entered',
  CATALOG: 'Catalog',
};

export interface PurchaseAllocation {
  id: string;
  purchaseItemId: string;
  supplierId: string;
  supplierName: string;
  // The site of ours its supplier is, which supplies by stock transfer and so unpriced; null for an external supplier
  supplyingSite: SupplyingSite | null;
  inventoryItemName: string;
  supplierQuotationItemId: string | null;
  quotationNumber: string | null;
  orderDate: string | null;
  // When it was released for ordering; a released allocation no longer changes
  releasedAt: string | null;
  // The units its supplier sells the item in, as set up on its supplier items
  soldUomIds: string[];
  uomId: string;
  uomSymbol: string;
  uomQty: number;
  primaryUomQty: number;
  unitPrice: CurrencyValue;
  // Set for a price of the content; the unit price is then what it comes to at the usual content
  contentPrice: ContentPrice | null;
  isPriced: boolean;
  // Where the price came from; null while unpriced
  priceSource: LinePriceSource | null;
  schemeBuyQty: number | null;
  schemeFreeQty: number | null;
  hasScheme: boolean;
  freePrimaryQty: number;
  state: PurchaseAllocationState;
  // The POs its schedule lines are on
  poNumbers: string[];
  // The stock transfers it is on, drafts included
  openToOrderPrimaryQty: number;
  onDraftPrimaryQty: number;
  orderedPrimaryQty: number;
  receivedPrimaryQty: number;
  invoicedPrimaryQty: number;
}

export const InternalSupplyPriceKindValues = { CATALOG: 'CATALOG', COST: 'COST', NONE: 'NONE' } as const;

// What one unit comes to from one of our own sites: its catalog's price, which releasing sets, its cost where no invoice
// follows, or why there is neither
export type InternalSupplyPrice =
  | {
      kind: typeof InternalSupplyPriceKindValues.CATALOG | typeof InternalSupplyPriceKindValues.COST;
      unitPrice: CurrencyValue;
    }
  | { kind: typeof InternalSupplyPriceKindValues.NONE; reason: string };

export interface PurchaseSourcingAllocation extends PurchaseAllocation {
  isEditable: boolean;
  // Null for a supplier that is not one of our own sites
  supplyPrice: InternalSupplyPrice | null;
}

export interface PurchaseItemSupplierProgress {
  supplierId: string;
  supplierName: string;
  allocated: number;
  ordered: number;
  inTransit: number;
  received: number;
  invoiced: number;
  display: Record<'allocated' | 'ordered' | 'inTransit' | 'received' | 'invoiced', DisplayQuantity | null>;
}

export type PurchaseItemProgressDisplay = Record<
  | 'primaryQty'
  | 'allocatedPrimaryQty'
  | 'orderedPrimaryQty'
  | 'inTransitPrimaryQty'
  | 'receivedPrimaryQty'
  | 'invoicedPrimaryQty',
  DisplayQuantity | null
>;

export interface PurchaseItemTableRow {
  id: string;
  inventoryItemId: string;
  siteId: string;
  siteName: string;
  siteCode: string;
  purchasingGroupId: string;
  isCallersGroup: boolean;
  inventoryItemName: string;
  inventoryItemCode: string;
  categoryName: string;
  primaryUomSymbol: string;
  primaryQty: number;
  allocatedPrimaryQty: number;
  orderedPrimaryQty: number;
  inTransitPrimaryQty: number;
  receivedPrimaryQty: number;
  invoicedPrimaryQty: number;
  quotingSupplierCount: number;
  suppliers: PurchaseItemSupplierProgress[];
  problems: PurchaseItemProblem[];
  sourcingRulesRequired: boolean;
  preferredSupplierId: string | null;
  neededBy: string | null;
  // The earliest of its suppliers' order-by dates; none until it is allocated
  orderBy: string | null;
  // Its order date, else today at its site; its supplier's lead time; the earliest delivery its live POs expect
  orderDay: string;
  // Today at its site
  today: string;
  leadTimeDays: number | null;
  expectedDeliveryDate: string | null;
  // Each supplier it is allocated to with its own order-by date and lead time
  supplierOrderBys: SupplierOrderBy[];
  defaultOrderDate: string | null;
  notes: string | null;
  // What its released allocations cover; releasedAt is set once they cover it all and none is left to release
  releasedPrimaryQty: number;
  releasedAt: string | null;
  releasedBy: string | null;
  display: PurchaseItemProgressDisplay;
}

// When one supplier a purchase item is allocated to must be ordered by, by its own lead time
export interface SupplierOrderBy {
  supplierId: string;
  supplierName: string;
  orderBy: string | null;
  leadTimeDays: number | null;
  lateToOrder: boolean;
}

// What needs a buyer's attention on a purchase item before it can be bought
export const PurchaseItemProblemCodeValues = {
  PURCHASING_BLOCKED: 'PURCHASING_BLOCKED',
  LATE_TO_ORDER: 'LATE_TO_ORDER',
} as const;
export type PurchaseItemProblemCode =
  (typeof PurchaseItemProblemCodeValues)[keyof typeof PurchaseItemProblemCodeValues];

export interface PurchaseItemProblem {
  code: PurchaseItemProblemCode;
  detail: string;
}

export type PurchaseItemsTableResponse = TableResponse<PurchaseItemTableRow>;

// An item the purchase's site carries that the purchase does not hold yet: its stock there as the site stock table shows
// it — with what is already on order (open POs and other Open purchases) — how much reaches its maximum, and its units
export interface PurchaseItemCandidateRow extends SiteStockTableItemData {
  // Maximum stock less on hand and on order, never below 0; null without stock levels
  upToMaxPrimaryQty: number | null;
  // The suggested quantity: up to the maximum in whole display units, at least one; null when none is needed or there
  // are no stock levels
  fillPrimaryQty: number | null;
  units: InventoryItemUnitData[];
}

export type PurchaseItemCandidatesTableResponse = TableResponse<PurchaseItemCandidateRow>;

// One allocation of an item on an Open purchase as the item list shows it, or the item alone while it has none
export interface PurchaseItemListRow {
  // The allocation's id, else the purchase item's
  id: string;
  purchaseItemId: string;
  allocationId: string | null;
  purchaseId: string;
  purchaseNumber: string;
  siteId: string;
  siteName: string;
  siteCode: string;
  purchasingGroupId: string;
  isCallersGroup: boolean;
  neededBy: string | null;
  inventoryItemId: string;
  inventoryItemName: string;
  inventoryItemCode: string;
  categoryName: string;
  uomSymbol: string;
  supplierId: string | null;
  supplierName: string | null;
  orderDate: string | null;
  purchaseWay: PurchaseWay | null;
  currencyCode: CurrencyCode | null;
  state: PurchaseAllocationState;
  poNumbers: string[];
  released: boolean;
  fullyAllocated: boolean;
  itemPrimaryQty: number;
  allocatedPrimaryQty: number;
  openToOrderPrimaryQty: number;
  onDraftPrimaryQty: number;
  orderedPrimaryQty: number;
  inTransitPrimaryQty: number;
  receivedPrimaryQty: number;
  invoicedPrimaryQty: number;
  display: Record<
    | 'itemPrimaryQty'
    | 'allocatedPrimaryQty'
    | 'openToOrderPrimaryQty'
    | 'onDraftPrimaryQty'
    | 'orderedPrimaryQty'
    | 'inTransitPrimaryQty'
    | 'receivedPrimaryQty'
    | 'invoicedPrimaryQty',
    DisplayQuantity | null
  >;
  stock: SiteStockData;
}

export type PurchaseItemListTableResponse = TableResponse<PurchaseItemListRow>;

export interface OrderListedPurchaseItemsPayload {
  allocationIds: string[];
  exchangeRates?: PurchaseExchangeRate[];
}

export interface ReleaseListedPurchaseItemsPayload {
  purchaseItemIds: string[];
  exchangeRates?: PurchaseExchangeRate[];
}

export interface BulkRemovePurchaseItemsPayload {
  id: string;
  // The purchase items to remove
  itemIds: string[];
}

export interface BulkAddPurchaseItemsPayload {
  id: string;
  // The site the items are needed at, and the desk they go to (else each site item's, else the purchase's); a site's
  // own purchase names neither, its items are for that site
  siteId?: string;
  purchasingGroupId?: string;
  // Each picked item with its quantity, in the item's primary unit
  items: { inventoryItemId: string; primaryQty: number }[];
  // The day every item added is needed by, and (the purchasing organization) the day its supplier is ordered
  neededBy?: string;
  defaultOrderDate?: string;
}

export const addItemsDatesSchema = z.object({
  neededBy: z.string().nullish(),
  defaultOrderDate: z.string().nullish(),
});

export type AddItemsDatesFormData = z.infer<typeof addItemsDatesSchema>;

export interface CreatedPurchaseItems {
  added: number;
}

export type PurchaseItemFacets = Record<PurchaseItemBucket | 'ALL', number>;

export interface PurchaseSupplierPurchaseOrder {
  id: string;
  poNumber: string;
  status: PurchaseOrderStatus;
  receiptStatus: PurchaseOrderReceiptStatus;
  invoiceStatus: PurchaseOrderBillingStatus;
  currencyCode: CurrencyCode;
}

export interface PurchaseSupplierDelivery {
  id: string;
  deliveryNumber: string;
  status: InboundDeliveryStatus;
  source: InboundDeliverySource;
  expectedDeliveryDate: string;
  receiptDraftId: string | null;
}

export interface PurchaseSupplierReceipt {
  id: string;
  grNumber: string;
  status: GoodsReceiptStatus;
  receivedDate: string;
}

export interface PurchaseSupplierBilling {
  id: string;
  documentNumber: string;
  status: SupplierBillingStatus;
  openHoldCount: number;
  isReceiveWithInvoice: boolean;
}

export interface PurchaseSupplierDocumentList {
  purchaseOrders: PurchaseSupplierPurchaseOrder[];
  deliveries: PurchaseSupplierDelivery[];
  receipts: PurchaseSupplierReceipt[];
  invoices: PurchaseSupplierBilling[];
}

export interface PurchaseRef {
  id: string;
  purchaseNumber: string;
}

export interface PurchaseSupplierDocuments {
  supplierId: string;
  supplierName: string;
  documents: PurchaseSupplierDocumentList;
}

// One supplier a purchase's items are allocated to: what it sources and how far its allocations got, in the items'
// primary units, with the POs they are on
export interface PurchaseSupplierSummary {
  supplierId: string;
  supplierName: string;
  itemCount: number;
  sourcedTotal: CurrencyValue;
  hasUnpricedAllocations: boolean;
  allocatedPrimaryQty: number;
  onDraftPrimaryQty: number;
  orderedPrimaryQty: number;
  receivedPrimaryQty: number;
  invoicedPrimaryQty: number;
  purchaseOrders: PurchaseSupplierPurchaseOrder[];
}

export interface PurchaseQuotationItem {
  id: string;
  purchaseItemId: string | null;
  inventoryItemId: string;
  inventoryItemName: string;
  uomId: string;
  uomSymbol: string;
  unitPrice: CurrencyValue;
  unitPricePerPrimary: CurrencyValue;
  schemeBuyQty: number | null;
  schemeFreeQty: number | null;
}

export interface PurchaseQuotation {
  id: string;
  // The site that requested it, or the legal entity, owns it
  legalEntityId: string | null;
  siteId: string | null;
  ownerScope: 'ORG' | 'LE' | 'SITE';
  ownerName: string;
  quotationNumber: string;
  supplierId: string;
  supplierName: string;
  isPosted: boolean;
  validFrom: string;
  validTo: string | null;
  currencyCode: CurrencyCode;
  pricedItemCount: number;
  itemCount: number;
}

export type PurchaseQuotationsTableResponse = TableResponse<PurchaseQuotation>;

export interface PurchaseItemQuote {
  quotationId: string;
  quotationNumber: string;
  supplierId: string;
  supplierName: string;
  isPosted: boolean;
  // Whether the item's site may buy it from the supplier; otherwise the quote is only there to compare
  isAllowed: boolean;
  validFrom: string;
  validTo: string | null;
  line: PurchaseQuotationItem;
}

export interface PurchaseItemView extends PurchaseItem {
  siteName: string;
  siteCode: string;
  categoryName: string;
  taxClassName: string;
  primaryUomDecimals: number;
  problems: PurchaseItemProblem[];
  // The earliest of its suppliers' order-by dates; none until it is allocated
  orderBy: string | null;
  // Its order date, else today at its site; its supplier's lead time; the earliest delivery its live POs expect
  orderDay: string;
  // Today at its site
  today: string;
  leadTimeDays: number | null;
  expectedDeliveryDate: string | null;
  // Each supplier it is allocated to with its own order-by date and lead time
  supplierOrderBys: SupplierOrderBy[];
  // How much of it has been received, in primary units
  receivedPrimaryQty: number;
  sourcingRulesRequired: boolean;
  preferredSupplierId: string | null;
  display: Record<'primaryQty' | 'allocatedPrimaryQty' | 'releasedPrimaryQty', DisplayQuantity | null>;
}

export interface PurchaseItemCounts {
  allocationCount: number;
  quoteCount: number;
  documentCount: number;
}

export interface PurchaseItemProgressSummary {
  primaryQty: number;
  allocatedPrimaryQty: number;
  orderedPrimaryQty: number;
  inTransitPrimaryQty: number;
  receivedPrimaryQty: number;
  invoicedPrimaryQty: number;
  suppliers: PurchaseItemSupplierProgress[];
  display: PurchaseItemProgressDisplay;
}

export interface PurchaseItemAllocationRow extends PurchaseSourcingAllocation {
  // The latest day to order so it arrives by the item's needed-by date, by its supplier's lead time in its unit
  orderBy: string | null;
  lateToOrder: boolean;
  // Its order date, else today at its site; its supplier's lead time; the earliest delivery its live POs expect
  orderDay: string;
  // Today at its site
  today: string;
  leadTimeDays: number | null;
  expectedDeliveryDate: string | null;
  display: Record<
    'primaryUomQty' | 'orderedPrimaryQty' | 'receivedPrimaryQty' | 'invoicedPrimaryQty',
    DisplayQuantity | null
  >;
}
export type PurchaseItemAllocationsTableResponse = TableResponse<PurchaseItemAllocationRow>;

export interface PurchaseItemQuoteRow extends PurchaseItemQuote {
  isLowest: boolean;
}
export type PurchaseItemQuotesTableResponse = TableResponse<PurchaseItemQuoteRow>;

// The kinds of document that move a purchase item once it is ordered
export const PurchaseItemDocumentTypeValues = {
  PURCHASE_ORDER: 'PURCHASE_ORDER',
  INBOUND_DELIVERY: 'INBOUND_DELIVERY',
  GOODS_RECEIPT: 'GOODS_RECEIPT',
  SUPPLIER_BILLING: 'SUPPLIER_BILLING',
} as const;
export type PurchaseItemDocumentType =
  (typeof PurchaseItemDocumentTypeValues)[keyof typeof PurchaseItemDocumentTypeValues];

export const purchaseItemDocumentTypeConfig: Record<PurchaseItemDocumentType, { label: string }> = {
  [PurchaseItemDocumentTypeValues.PURCHASE_ORDER]: { label: 'Purchase Order' },
  [PurchaseItemDocumentTypeValues.INBOUND_DELIVERY]: { label: 'Inbound Delivery' },
  [PurchaseItemDocumentTypeValues.GOODS_RECEIPT]: { label: 'Goods Receipt' },
  [PurchaseItemDocumentTypeValues.SUPPLIER_BILLING]: { label: 'Supplier Invoice' },
};

export const purchaseItemDocumentTypeOptions = Object.values(PurchaseItemDocumentTypeValues).map((value) => ({
  value,
  label: purchaseItemDocumentTypeConfig[value].label,
}));

interface PurchaseItemDocumentLine {
  lineId: string;
  documentId: string;
  documentNumber: string;
  date: string;
  supplierId: string;
  supplierName: string;
  primaryQty: number;
  display: Record<'primaryQty', DisplayQuantity | null>;
}

export type PurchaseItemDocument = PurchaseItemDocumentLine &
  (
    | { type: typeof PurchaseItemDocumentTypeValues.PURCHASE_ORDER; status: PurchaseOrderStatus }
    | { type: typeof PurchaseItemDocumentTypeValues.INBOUND_DELIVERY; status: InboundDeliveryStatus }
    | { type: typeof PurchaseItemDocumentTypeValues.GOODS_RECEIPT; status: GoodsReceiptStatus }
    | { type: typeof PurchaseItemDocumentTypeValues.SUPPLIER_BILLING; status: SupplierBillingStatus }
  );
export type PurchaseItemDocumentsTableResponse = TableResponse<PurchaseItemDocument>;

// The item's stock at the purchase's site; requestedPrimaryQty and the display's requested and withOrders are other
// purchases' alone, with what this purchase still requests set apart
export interface PurchaseItemSiteStock extends SiteStockData {
  status: SiteItemStatus;
  blockedReason: string | null;
  thisPurchasePrimaryQty: number;
}

export interface PurchaseSettings {
  siteId: string;
  sourcingRulesRequired: boolean;
  updateSupplierItemsFromOrders: boolean;
  quarantineLocationId: string | null;
  quarantineLocationName: string | null;
}

export interface PurchaseSettingsRow extends PurchaseSettings {
  siteName: string;
  siteCode: string;
}

export type UpdatePurchaseSettingsPayload = Pick<PurchaseSettings, 'siteId'> &
  Partial<Pick<PurchaseSettings, 'sourcingRulesRequired' | 'updateSupplierItemsFromOrders' | 'quarantineLocationId'>>;

export interface ItemSiteSourcingRow {
  id: string;
  inventoryItemId: string;
  inventoryItemName: string;
  uomSymbol: string;
  siteId: string;
  siteName: string;
  siteCode: string;
  status: SiteItemStatus;
  sourcingRulesRequired: boolean;
  siteSourcingRulesRequired: boolean;
  sourceCount: number;
  purchasingGroupId: string;
  purchasingGroupName: string | null;
  purchasingGroupCode: string | null;
}

export type ItemSiteSourcingTableResponse = TableResponse<ItemSiteSourcingRow>;

export interface SetItemSiteSourcingRulesRequiredVars {
  inventoryItemId: string;
  siteId: string;
  required: boolean;
}

export const quarantineLocationSchema = z.object({ quarantineLocationId: z.uuid().optional() });
export type QuarantineLocationFormData = z.infer<typeof quarantineLocationSchema>;

export interface PurchaseItemComparison {
  item: PurchaseItemTableRow;
  quotes: PurchaseItemQuote[];
  allocations: PurchaseSourcingAllocation[];
}

export type PurchaseItemComparisonTableResponse = TableResponse<PurchaseItemComparison>;

export type PurchaseDetail = PurchaseData;

export interface PurchaseCounts {
  itemCount: number;
  supplierCount: number;
  quotationCount: number;
}

export interface PurchaseProgressSummary extends PurchaseProgress {
  summary: PurchaseSummary | null;
}

export interface PurchaseActions {
  availableActions: PurchaseAction[];
  blockers: PurchaseBlockers;
}

export interface PurchaseRefPayload {
  id: string;
}

export interface RejectPurchasePayload {
  id: string;
  reason: string;
}

export interface CreatePurchasePayload {
  notes?: string;
  quotationsRequired: boolean;
  minQuotations?: number;
  // A site to hand the purchase to, as that site's own draft
  siteId?: string;
}

// A purchase a site raises for itself, bought by one of the purchasing organizations serving it
export interface CreateSitePurchasePayload {
  purchasingOrganizationId: string;
  notes?: string;
}

export const PurchaseOwnershipValues = {
  SITE: 'SITE',
  CENTRAL: 'CENTRAL',
} as const;
export type PurchaseOwnership = (typeof PurchaseOwnershipValues)[keyof typeof PurchaseOwnershipValues];

export const purchaseOwnershipConfig: Record<PurchaseOwnership, { label: string }> = {
  SITE: { label: 'Site Purchases' },
  CENTRAL: { label: 'Central Purchases' },
};

export interface ChangePurchaseNotesPayload {
  id: string;
  notes: string | null;
}

export interface EnablePurchaseQuotationsPayload {
  id: string;
  minQuotations: number;
}

export interface DisablePurchaseQuotationsPayload {
  id: string;
  reason: string;
}

export interface ChangePurchaseMinQuotationsPayload {
  id: string;
  minQuotations: number;
  reason?: string | null;
}

export interface CancelPurchasePayload {
  id: string;
  reason: string;
}

export interface PurchaseItemRef {
  id: string;
  itemId: string;
}

export interface AddPurchaseItemPayload {
  id: string;
  inventoryItemId: string;
  // Named by a purchasing organization; a site's own purchase is for that site
  siteId?: string;
  purchasingGroupId?: string;
  primaryQty: number;
  neededBy?: string;
  defaultOrderDate?: string;
  notes?: string;
}

export interface UpdatePurchaseItemPayload extends PurchaseItemRef {
  purchasingGroupId?: string;
  primaryQty?: number;
  neededBy?: string | null;
  defaultOrderDate?: string | null;
  notes?: string | null;
}

export interface SetPurchaseItemsDefaultOrderDatePayload {
  id: string;
  purchaseItemIds: string[];
  defaultOrderDate: string | null;
}

export interface SetPurchaseItemsNeededByPayload {
  id: string;
  purchaseItemIds: string[];
  neededBy: string | null;
}

export interface RequestPurchaseQuotationPayload {
  id: string;
  supplierId: string;
}

export interface RequestedPurchaseQuotation {
  quotationId: string;
}

export interface PurchaseAllocationRef {
  id: string;
  allocationId: string;
}

export interface AddPurchaseAllocationPayload {
  id: string;
  purchaseItemId: string;
  supplierId: string;
  uomId: string;
  // In the item's primary unit; the server reads it in uomId, which must take it exactly
  primaryQty: number;
  unitPrice?: CurrencyValue;
  pricedByContent?: boolean;
  schemeBuyQty?: number;
  schemeFreeQty?: number;
  orderDate?: string;
}

export interface AddPurchaseAllocationsFromPreferredPayload {
  id: string;
  purchaseItemIds: string[];
}

export interface AddPurchaseAllocationsFromQuotationPayload {
  id: string;
  supplierQuotationId?: string;
  supplierQuotationItemIds?: string[];
}

export interface UpdatePurchaseAllocationPayload extends PurchaseAllocationRef {
  uomId?: string;
  // In the item's primary unit; the server reads it in uomId, which must take it exactly
  primaryQty?: number;
  unitPrice?: CurrencyValue | null;
  pricedByContent?: boolean;
  schemeBuyQty?: number | null;
  schemeFreeQty?: number | null;
  orderDate?: string | null;
}

// A rate from a supplier's currency into a legal entity's currency (the LE of the site the draft PO is for)
export interface PurchaseExchangeRate {
  currencyCode: CurrencyCode;
  toCurrencyCode?: CurrencyCode;
  rate: ExchangeRatio;
}

export interface PurchaseItemIdsPayload {
  id: string;
  itemIds: string[];
}

export interface ReleasePurchaseItemsPayload extends PurchaseItemIdsPayload {
  // One rate per currency pair a new draft PO needs
  exchangeRates?: PurchaseExchangeRate[];
}

export interface PurchaseAllocationIdsPayload {
  id: string;
  allocationIds: string[];
}

export interface ReleasePurchaseAllocationsPayload extends PurchaseAllocationIdsPayload {
  // One rate per currency pair a new draft PO needs
  exchangeRates?: PurchaseExchangeRate[];
}

// A draft PO a release joins (or makes, when new) for a site, a supplier, a purchasing group and a currency, with the
// items it takes
export interface PurchaseReleaseDraft {
  siteId: string;
  legalEntityId: string;
  purchasingGroupId: string;
  supplierId: string;
  supplierName: string;
  currencyCode: CurrencyCode;
  purchaseOrderId: string | null;
  poNumber: string | null;
  isNew: boolean;
  needsRate: boolean;
  itemIds: string[];
  allocationIds: string[];
}

// A supplier of an item not set up at the legal entity of the item's site, so its PO could not be billed there
export interface PurchaseReleaseMissingLegalEntity {
  supplierId: string;
  supplierName: string;
  legalEntityId: string;
}

export interface PurchaseReleaseBlocker {
  itemId: string;
  // The allocation refused, in an allocation release; null in an item release
  allocationId: string | null;
  problems: string[];
  missingLegalEntities: PurchaseReleaseMissingLegalEntity[];
}

// A currency pair a release needs a rate for: a supplier's currency into a legal entity's
export interface PurchaseReleaseRate {
  currencyCode: CurrencyCode;
  toCurrencyCode: CurrencyCode;
}

export interface PurchaseReleasePreview {
  drafts: PurchaseReleaseDraft[];
  ratesNeeded: PurchaseReleaseRate[];
  // Items of suppliers received directly: released, they wait for a direct receipt or a Receive with Invoice
  waitingItemIds: string[];
  waitingAllocationIds: string[];
  blockers: PurchaseReleaseBlocker[];
}

export interface ClosePurchasePayload {
  id: string;
  reason?: string;
}

export interface CreatePurchaseSupplierBillingPayload {
  siteId?: string;
  purchasingOrganizationId: string;
  supplierId: string;
  documentNumber: string;
  documentDate: string;
  taxDate?: string;
  currencyCode: CurrencyCode;
  exchangeRate?: ExchangeRatio;
  purchaseIds?: string[];
}

export interface CreatedPurchaseSupplierBilling {
  supplierBillingId: string;
}

const purchaseShape = {
  notes: z.string(),
  quotationsRequired: z.boolean(),
  minQuotations: zodNumericField({
    required: 'Enter how many quotations are needed',
    integer: true,
    positive: true,
    nonZero: true,
  }),
};

// Who a new purchase is for: the purchasing organization itself, buying for any of its sites, or one site it is handed to
// as that site's draft
export const PurchaseRaisedForValues = {
  PURCHASING_ORG: 'PURCHASING_ORG',
  SITE: 'SITE',
} as const;
export type PurchaseRaisedFor = (typeof PurchaseRaisedForValues)[keyof typeof PurchaseRaisedForValues];

export const PURCHASE_RAISED_FOR_OPTIONS: { value: PurchaseRaisedFor; label: string; description: string }[] = [
  {
    value: PurchaseRaisedForValues.PURCHASING_ORG,
    label: 'Purchasing organization',
    description: 'You buy it, with items for any of your sites',
  },
  {
    value: PurchaseRaisedForValues.SITE,
    label: 'A site',
    description: 'The site gets it as its draft, to fill and submit for approval',
  },
];

export const createPurchaseSchema = z.discriminatedUnion(
  'raisedFor',
  [
    z.object({ ...purchaseShape, raisedFor: z.literal(PurchaseRaisedForValues.PURCHASING_ORG) }),
    z.object({
      ...purchaseShape,
      raisedFor: z.literal(PurchaseRaisedForValues.SITE),
      siteId: z.uuid('Site is required'),
    }),
  ],
  { error: 'Choose who the purchase is for' },
);

export type CreatePurchaseFormData = z.infer<typeof createPurchaseSchema>;

export const createSitePurchaseSchema = z.object({
  purchasingOrganizationId: z.uuid('Purchasing org is required'),
  notes: purchaseShape.notes,
});

export type CreateSitePurchaseFormData = z.infer<typeof createSitePurchaseSchema>;

export const purchaseNotesSchema = z.object({ notes: purchaseShape.notes });

export type PurchaseNotesFormData = z.infer<typeof purchaseNotesSchema>;

export const purchaseMinQuotationsSchema = z.object({ minQuotations: purchaseShape.minQuotations });

export type PurchaseMinQuotationsFormData = z.infer<typeof purchaseMinQuotationsSchema>;

export const changePurchaseMinQuotationsSchema = z.object({
  minQuotations: purchaseShape.minQuotations,
  reason: z.string().max(1000, 'Reason must be at most 1000 characters'),
});

export type ChangePurchaseMinQuotationsFormData = z.infer<typeof changePurchaseMinQuotationsSchema>;

export const purchaseReasonSchema = z.object({
  reason: z
    .string({ error: 'Reason is required' })
    .trim()
    .min(1, 'Reason is required')
    .max(1000, 'Reason must be at most 1000 characters'),
});

export type PurchaseReasonFormData = z.infer<typeof purchaseReasonSchema>;

const orderDateField = z.string().nullish();

const purchaseItemShape = {
  primaryQty: zodNumericField({ required: 'Quantity is required', positive: true, nonZero: true }),
  neededBy: z.string().nullish(),
  defaultOrderDate: orderDateField,
  notes: z.string(),
};

// The add-item form; the quantity keeps to the decimals the item's primary unit takes, whatever unit it is typed in.
// A purchasing organization picks the site; a site's own purchase is for that site
export function buildAddPurchaseItemSchema({
  decimals,
  requiresSite,
}: {
  // Unknown until an item is picked
  decimals: number | undefined;
  requiresSite: boolean;
}) {
  return z.object({
    siteId: requiresSite ? z.uuid('Site is required') : z.uuid().optional(),
    inventoryItemId: z.uuid('Item is required'),
    ...purchaseItemShape,
    primaryQty: zodNumericField({
      required: 'Quantity is required',
      positive: true,
      nonZero: true,
      decimals,
      integerMessage: `Must come to a whole number of ${PRIMARY_UNIT_PLACEHOLDER}`,
    }),
  });
}

export type AddPurchaseItemFormData = z.infer<ReturnType<typeof buildAddPurchaseItemSchema>>;

export const updatePurchaseItemSchema = z.object(purchaseItemShape);

export type UpdatePurchaseItemFormData = z.infer<typeof updatePurchaseItemSchema>;

export const setPurchaseItemsOrderDateSchema = z.object({ defaultOrderDate: orderDateField });

export type SetPurchaseItemsOrderDateFormData = z.infer<typeof setPurchaseItemsOrderDateSchema>;

export const setPurchaseItemsNeededBySchema = z.object({ neededBy: z.string().nullish() });

export type SetPurchaseItemsNeededByFormData = z.infer<typeof setPurchaseItemsNeededBySchema>;

export const requestPurchaseQuotationSchema = z.object({
  supplierId: z.uuid('Supplier is required'),
});

export type RequestPurchaseQuotationFormData = z.infer<typeof requestPurchaseQuotationSchema>;

// The units an allocation may be ordered in, and the item's primary unit
export interface AllocationUnitRules {
  units: QuantityUnit[];
  primaryUnitId: string;
}

export interface AllocationLimit {
  // What the item still needs beyond what its other allocations cover, free goods included, in the primary unit
  leftPrimaryQty: number;
  // The step the supplier sells each unit in; none until its supplier's are loaded
  orderMultiples: PurchaseItemOrderMultiple[];
}

// The step a supplier sells a purchase item in one unit in, at the item's site; null for any quantity
export interface PurchaseItemOrderMultiple {
  uomId: string;
  orderMultiple: number | null;
}

// The step the supplier sells the unit in, null when it sells any quantity or does not sell the unit
function orderMultipleOf(unit: QuantityUnit, { orderMultiples }: AllocationLimit): number | null {
  return orderMultiples.find((multiple) => multiple.uomId === unit.id)?.orderMultiple ?? null;
}

// A free-goods scheme as the allocation form holds it, its quantities in the unit the allocation is ordered in
export interface AllocationSchemeInput {
  hasScheme?: boolean | null;
  schemeBuyQty?: number | null;
  schemeFreeQty?: number | null;
}

// The most an allocation may pay for in a unit, as the server allows it: what its paid quantity and the free goods its
// scheme brings reach what the item still needs with — rounded up to a whole unit for a pack, or to the whole buy block
// a free block comes with, at the decimals the unit takes, and to the supplier's next order multiple — in that unit and in
// the primary unit
export function allocationMax(
  anchor: QuantityUnit,
  primaryUnitId: string,
  limit: AllocationLimit,
  scheme: AllocationSchemeInput = {},
): { qty: Decimal; primaryQty: number } {
  const size = unitSize(anchor);
  const qty = roundUpToMultiple(
    paidQtyToCover(
      Decimal.max(0, limit.leftPrimaryQty).div(size),
      scheme.schemeBuyQty,
      scheme.schemeFreeQty,
      scheme.hasScheme,
      entryDecimals(anchor, primaryUnitId),
    ),
    orderMultipleOf(anchor, limit),
  );
  return { qty, primaryQty: qty.times(size).toDecimalPlaces(3).toNumber() };
}

// Rejects a quantity past what the item still needs, in the unit it is ordered in
function enforceAllocationMax(
  data: { uomId?: string; primaryQty?: number } & AllocationSchemeInput,
  ctx: z.RefinementCtx,
  { units, primaryUnitId }: AllocationUnitRules,
  limit: AllocationLimit,
) {
  const anchor = units.find((unit) => unit.id === data.uomId);
  if (data.primaryQty == null || !anchor) return;
  const max = allocationMax(anchor, primaryUnitId, limit, data);
  if (new Decimal(data.primaryQty).lte(max.primaryQty)) return;
  ctx.addIssue({
    code: 'custom',
    path: ['primaryQty'],
    message: max.qty.isZero()
      ? 'Nothing is left to allocate'
      : `At most ${quantityPlaceholder(max.primaryQty)} — ${data.hasScheme ? 'with its free goods, that is ' : ''}what the item still needs`,
  });
}

// Rejects a quantity the supplier does not sell its unit in, naming the step it does
function enforceOrderMultiple(
  data: { uomId?: string; primaryQty?: number },
  ctx: z.RefinementCtx,
  { units }: AllocationUnitRules,
  limit: AllocationLimit,
) {
  const unit = units.find((candidate) => candidate.id === data.uomId);
  if (!data.primaryQty || !unit) return;
  const orderMultiple = orderMultipleOf(unit, limit);
  const quantity = new Decimal(data.primaryQty).div(unitSize(unit)).toDecimalPlaces(3);
  if (isWholeMultiple(quantity, orderMultiple)) return;
  ctx.addIssue({
    code: 'custom',
    path: ['primaryQty'],
    message: `Sold in multiples of ${orderMultiple} ${unit.symbol}: ${roundUpToMultiple(quantity, orderMultiple)} ${unit.symbol} is the next`,
  });
}

const purchaseAllocationShape = {
  uomId: z.uuid('Unit is required'),
  primaryQty: zodNumericField({ required: 'Quantity is required', positive: true, nonZero: true }),
  unitPrice: zodCurrencyField({ optional: true }),
  pricedByContent: z.boolean(),
  orderDate: orderDateField,
  ...poSchemeShape,
};

// Rejects a unit it may not be ordered in, and a quantity that is not a whole number of the pack it is ordered in, naming
// the largest smaller unit that takes it whole
function enforceOrderingUnit(
  data: { uomId?: string; primaryQty?: number },
  ctx: z.RefinementCtx,
  { units, primaryUnitId }: AllocationUnitRules,
) {
  if (data.primaryQty == null) return;
  const anchor = units.find((unit) => unit.id === data.uomId);
  if (!anchor) {
    ctx.addIssue({ code: 'custom', path: ['primaryQty'], message: 'Unit is required' });
    return;
  }
  const isPack = anchor.id !== primaryUnitId && anchor.isPack !== false;
  const isWholeIn = (unit: QuantityUnit) => new Decimal(data.primaryQty ?? 0).div(unitSize(unit)).isInteger();
  if (!isPack || isWholeIn(anchor)) return;
  const smaller = units
    .filter((unit) => unitSize(unit).lt(unitSize(anchor)))
    .sort((a, b) => unitSize(b).cmp(unitSize(a)))
    .find((unit) => unit.id === primaryUnitId || (unit.isPack !== false && isWholeIn(unit)));
  ctx.addIssue({
    code: 'custom',
    path: ['primaryQty'],
    message: smaller ? `Whole ${anchor.symbol} only — or order in ${smaller.symbol}` : `Whole ${anchor.symbol} only`,
  });
}

// The add-allocation form; its quantity is held in the primary unit, ordered in the unit it reads in and no more than
// the item still needs
export function buildAddPurchaseAllocationSchema(rules: AllocationUnitRules, limit: AllocationLimit) {
  return z
    .object({ supplierId: z.uuid('Supplier is required'), ...purchaseAllocationShape })
    .superRefine((data, ctx) => {
      enforceSchemeRatio(data, ctx);
      enforceOrderingUnit(data, ctx, rules);
      enforceOrderMultiple(data, ctx, rules, limit);
      enforceAllocationMax(data, ctx, rules, limit);
    });
}

export type AddPurchaseAllocationFormData = z.infer<ReturnType<typeof buildAddPurchaseAllocationSchema>>;

// The edit-allocation form, held and checked as the add form is
export function buildUpdatePurchaseAllocationSchema(rules: AllocationUnitRules, limit: AllocationLimit) {
  return z.object(purchaseAllocationShape).superRefine((data, ctx) => {
    enforceSchemeRatio(data, ctx);
    enforceOrderingUnit(data, ctx, rules);
    enforceOrderMultiple(data, ctx, rules, limit);
    enforceAllocationMax(data, ctx, rules, limit);
  });
}

export type UpdatePurchaseAllocationFormData = z.infer<ReturnType<typeof buildUpdatePurchaseAllocationSchema>>;

const requiredDate = (message: string) => z.string({ error: message }).min(1, message);

// Asks for the rate only when the amounts are in another currency than the legal entity's
export function requireForeignRate(
  data: { currencyCode: CurrencyCode; exchangeRate?: number },
  ctx: z.RefinementCtx,
  leCurrencyCode: CurrencyCode,
) {
  if (data.currencyCode === leCurrencyCode || data.exchangeRate != null) return;
  ctx.addIssue({ code: 'custom', path: ['exchangeRate'], message: 'Exchange rate is required' });
}

// One rate to the legal entity's currency per foreign currency a release or a receipt orders in
export const purchaseExchangeRatesShape = z.array(
  z.object({
    currencyCode: zodCurrencyCode(),
    toCurrencyCode: zodCurrencyCode().optional(),
    rate: exchangeRateField(),
  }),
);

export const releasePurchaseItemsSchema = z.object({ exchangeRates: purchaseExchangeRatesShape });

export type ReleasePurchaseItemsFormData = z.infer<typeof releasePurchaseItemsSchema>;

export const purchaseCloseReasonSchema = z.object({
  reason: z.string().max(1000, 'Reason must be at most 1000 characters'),
});

export type PurchaseCloseReasonFormData = z.infer<typeof purchaseCloseReasonSchema>;

// The supplier invoice header of a supplier; the exchange rate is asked only for a currency other than the legal entity's
export function buildPurchaseSupplierBillingSchema({ leCurrencyCode }: { leCurrencyCode: CurrencyCode }) {
  return z
    .object({
      purchasingOrganizationId: z.uuid('Purchasing org is required'),
      supplierId: z.uuid('Supplier is required'),
      documentNumber: z
        .string({ error: 'Invoice number is required' })
        .trim()
        .min(1, 'Invoice number is required')
        .max(100, 'Invoice number must be at most 100 characters'),
      documentDate: requiredDate('Invoice date is required'),
      taxDate: requiredDate('Tax date is required'),
      currencyCode: zodCurrencyCode('Currency is required'),
      exchangeRate: exchangeRateField().optional(),
    })
    .superRefine((data, ctx) => requireForeignRate(data, ctx, leCurrencyCode));
}

export type PurchaseSupplierBillingFormData = z.infer<ReturnType<typeof buildPurchaseSupplierBillingSchema>>;

export type PurchaseSelectSource = 'id' | 'purchaseNumber' | 'stage';

export type PurchaseSelectSort = 'newest' | 'number';

export interface SetItemSitePurchasingGroupVars {
  inventoryItemId: string;
  siteId: string;
  data: { purchasingGroupId: string };
}
