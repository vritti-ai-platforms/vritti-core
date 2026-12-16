import { type PurchaseType, PurchaseTypeValues, purchaseTypeEnum } from './enums';

export const PurchaseFlowStepValues = {
  PURCHASE_ORDER: 'PURCHASE_ORDER',
  INBOUND_DELIVERY: 'INBOUND_DELIVERY',
  GOODS_RECEIPT: 'GOODS_RECEIPT',
  RECEIVE_WITH_INVOICE: 'RECEIVE_WITH_INVOICE',
  SUPPLIER_INVOICE: 'SUPPLIER_INVOICE',
  SELF_INVOICE: 'SELF_INVOICE',
  STOCK_TRANSFER: 'STOCK_TRANSFER',
  TRANSFER_ISSUE: 'TRANSFER_ISSUE',
  TRANSFER_RECEIPT: 'TRANSFER_RECEIPT',
} as const;
export type PurchaseFlowStep = (typeof PurchaseFlowStepValues)[keyof typeof PurchaseFlowStepValues];

export interface PurchaseTypeFlow {
  steps: readonly PurchaseFlowStep[];
  description: string;
  // Whether a supplier may be set to it; a type whose flow is not built yet is kept only where it already is
  available: boolean;
}

const {
  PURCHASE_ORDER,
  INBOUND_DELIVERY,
  GOODS_RECEIPT,
  RECEIVE_WITH_INVOICE,
  SUPPLIER_INVOICE,
  SELF_INVOICE,
  STOCK_TRANSFER,
  TRANSFER_ISSUE,
  TRANSFER_RECEIPT,
} = PurchaseFlowStepValues;

export const PURCHASE_TYPE_FLOWS: Record<PurchaseType, PurchaseTypeFlow> = {
  [PurchaseTypeValues.STANDARD]: {
    steps: [PURCHASE_ORDER, GOODS_RECEIPT, SUPPLIER_INVOICE],
    description: 'Order on a purchase order, receive the goods, then match the supplier invoice to both.',
    available: true,
  },
  [PurchaseTypeValues.ANNOUNCED]: {
    steps: [PURCHASE_ORDER, INBOUND_DELIVERY, GOODS_RECEIPT, SUPPLIER_INVOICE],
    description: 'Order on a purchase order; each shipment is announced as an inbound delivery before it arrives.',
    available: true,
  },
  [PurchaseTypeValues.ORDER_INVOICE_WITH_GOODS]: {
    steps: [PURCHASE_ORDER, RECEIVE_WITH_INVOICE],
    description: "Order on a purchase order; the supplier's invoice arrives with the goods and both post together.",
    available: true,
  },
  [PurchaseTypeValues.DIRECT_RECEIPT]: {
    steps: [GOODS_RECEIPT, SUPPLIER_INVOICE],
    description:
      'Goods arrive without an order and the supplier invoice follows; the purchase order is made behind the receipt.',
    available: true,
  },
  [PurchaseTypeValues.DIRECT_PURCHASE]: {
    steps: [RECEIVE_WITH_INVOICE],
    description: 'Goods and their invoice arrive together without an order; the purchase order is made behind them.',
    available: true,
  },
  [PurchaseTypeValues.PREPAID]: {
    steps: [PURCHASE_ORDER, SUPPLIER_INVOICE, GOODS_RECEIPT],
    description: 'Order on a purchase order and pay its invoice before the goods arrive, as for imports.',
    available: false,
  },
  [PurchaseTypeValues.SELF_INVOICING]: {
    steps: [PURCHASE_ORDER, GOODS_RECEIPT, SELF_INVOICE],
    description: 'Order on a purchase order; the invoice is drafted from the receipt at the order prices.',
    available: true,
  },
  [PurchaseTypeValues.STOCK_TRANSFER]: {
    steps: [STOCK_TRANSFER, TRANSFER_ISSUE, TRANSFER_RECEIPT],
    description:
      'One of our sites supplies the goods on a stock transfer: it issues them and the receiving site receives them.',
    available: true,
  },
};

// The purchase types whose flow passes the test, in the enum's order
export function purchaseTypesWhere(test: (steps: readonly PurchaseFlowStep[]) => boolean): PurchaseType[] {
  return purchaseTypeEnum.enumValues.filter((type) => test(PURCHASE_TYPE_FLOWS[type].steps));
}

// Whether a purchase type orders on a purchase order before anything arrives
export function ordersFirst(type: PurchaseType): boolean {
  return PURCHASE_TYPE_FLOWS[type].steps[0] === PURCHASE_ORDER;
}

// Whether a purchase type moves stock from one of our own sites on a stock transfer rather than buying it
export function transfersStock(type: PurchaseType): boolean {
  return PURCHASE_TYPE_FLOWS[type].steps[0] === STOCK_TRANSFER;
}

// Whether a purchase type may stay unpriced: until the invoice that comes with or after its goods prices it, or for
// good when it transfers stock between our own sites
export function allowsUnpriced(type: PurchaseType): boolean {
  return !ordersFirst(type);
}

const SMALL_WORDS = new Set(['WITH', 'AND', 'OF', 'TO']);

// A purchase type's name as people read it: its words, capitalised, small words kept lower
export function purchaseTypeLabel(type: PurchaseType): string {
  return type
    .split('_')
    .map((word, index) =>
      index > 0 && SMALL_WORDS.has(word) ? word.toLowerCase() : word.charAt(0) + word.slice(1).toLowerCase(),
    )
    .join(' ');
}

export const ORDERED_FIRST_PURCHASE_TYPES: PurchaseType[] = purchaseTypesWhere((steps) => steps[0] === PURCHASE_ORDER);

export const TRANSFERRED_PURCHASE_TYPES: PurchaseType[] = purchaseTypesWhere((steps) => steps[0] === STOCK_TRANSFER);

export const DIRECT_PURCHASE_TYPES: PurchaseType[] = purchaseTypesWhere(
  (steps) => steps[0] === GOODS_RECEIPT || steps[0] === RECEIVE_WITH_INVOICE,
);

// Whether a purchase type is received directly, without an order, its purchase order made behind the goods
export function receivedDirectly(type: PurchaseType): boolean {
  return DIRECT_PURCHASE_TYPES.includes(type);
}

export const RECEIVED_FIRST_PURCHASE_TYPES: PurchaseType[] = purchaseTypesWhere((steps) => steps[0] === GOODS_RECEIPT);

export const RECEIVED_WITH_INVOICE_PURCHASE_TYPES: PurchaseType[] = purchaseTypesWhere(
  (steps) => steps[0] === RECEIVE_WITH_INVOICE,
);

export const ORDERED_WITH_INVOICE_PURCHASE_TYPES: PurchaseType[] = purchaseTypesWhere(
  (steps) => steps[0] === PURCHASE_ORDER && steps.includes(RECEIVE_WITH_INVOICE),
);

export const SUPPLIER_INVOICE_PURCHASE_TYPES: PurchaseType[] = purchaseTypesWhere((steps) =>
  steps.includes(SUPPLIER_INVOICE),
);

export const SELF_INVOICED_PURCHASE_TYPES: PurchaseType[] = purchaseTypesWhere((steps) => steps.includes(SELF_INVOICE));
