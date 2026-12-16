import { SITE_ORDERS } from '@vritti/commerce-permissions/orders';
import type { OrderAction, OrderData, OrderShipmentStatus, OrderStatus } from '@/schemas/orders';

export interface OrderActionConfig {
  label: string;
  // What the confirmation tells staff before the action runs
  description: string;
  // The status the action moves: the order's, or its shipment's
  status?: OrderStatus;
  shipmentStatus?: OrderShipmentStatus;
  // primary is the step forward; secondary a side step; destructive ends something
  tone: 'primary' | 'secondary' | 'destructive';
  permission?: string;
}

export const ORDER_UNDO_ACTIONS: OrderAction[] = ['UNDO_PICK_LIST', 'UNDO_PACKING'];

// The steps staff take on an order, as buttons. Holding, lifting a hold and cancelling have their own places on the
// page, so they are not listed here
export const ORDER_STEP_ACTIONS: Partial<Record<OrderAction, OrderActionConfig>> = {
  START_PACKING: {
    label: 'Generate Pick List',
    description: 'Stock still missing is set aside where there is any, and the order moves to Packing in progress.',
    status: 'PACKING_IN_PROGRESS',
    tone: 'primary',
  },
  UNDO_PICK_LIST: {
    label: 'Back to Unfulfilled',
    description:
      'The order moves back to Unfulfilled. Its packages are deleted and the stock set aside for it is freed.',
    tone: 'secondary',
    permission: SITE_ORDERS.undoPickList,
  },
  MARK_PACKED: {
    label: 'Complete Packing',
    description: 'The picked items move to the shipping location. The order moves to Shipment pending.',
    shipmentStatus: 'PICKUP_PENDING',
    tone: 'primary',
  },
  UNDO_PACKING: {
    label: 'Reopen Packing',
    description:
      'The order moves back to Packing in progress. Its packages stay as they are and can be reopened one by one.',
    tone: 'secondary',
    permission: SITE_ORDERS.undoPacking,
  },
  HAND_OVER: {
    label: 'Hand Over',
    description: 'The order leaves the store and its items are taken out of stock.',
    status: 'FULFILLED',
    shipmentStatus: 'IN_TRANSIT',
    tone: 'primary',
  },
  SEND_OUT_FOR_DELIVERY: {
    label: 'Out for Delivery',
    description: 'The courier is on the way to the customer.',
    shipmentStatus: 'OUT_FOR_DELIVERY',
    tone: 'primary',
  },
  MARK_DELIVERED: {
    label: 'Mark Delivered',
    description: 'The customer has the order. An amount due on delivery is marked collected.',
    shipmentStatus: 'DELIVERED',
    tone: 'primary',
  },
  MARK_DELIVERY_FAILED: {
    label: 'Delivery Failed',
    description: 'The courier could not hand the order over. It can be sent out again, or back to the store.',
    shipmentStatus: 'DELIVERY_FAILED',
    tone: 'destructive',
  },
  RETURN_TO_ORIGIN: {
    label: 'Return to Store',
    description: 'The courier brings the order back. The order is marked as returning.',
    shipmentStatus: 'RETURNING',
    tone: 'primary',
  },
  MARK_RETURN_RECEIVED: {
    label: 'Return Received',
    description: 'The store has the order back. The order is marked returned.',
    shipmentStatus: 'RETURNED',
    tone: 'primary',
  },
  MARK_LOST: {
    label: 'Mark Lost',
    description: 'The shipment is lost. Decide the refund with the customer.',
    shipmentStatus: 'LOST',
    tone: 'destructive',
  },
  START_RETURN: {
    label: 'Start Return',
    description: 'The customer is sending the order back.',
    status: 'RETURN_INITIATED',
    tone: 'secondary',
  },
  MARK_RETURNED: {
    label: 'Mark Returned',
    description: 'The store has the order back.',
    status: 'RETURNED',
    tone: 'primary',
  },
};

const BEFORE_FULFILLMENT: OrderStatus[] = [
  'UNFULFILLED',
  'PACKING_IN_PROGRESS',
  'SHIPMENT_PENDING',
  'READY_FOR_PICKUP',
];

// The statuses the order walks, in order, as the steps of its bar. An order nobody ships skips the two shipment
// steps; a partly sent one ends on Partially Fulfilled. The two return steps show only once a return has started
export function orderStatusSteps({
  status,
  shipmentStatus,
}: Pick<OrderData, 'status' | 'shipmentStatus'>): OrderStatus[] {
  const start = shipmentStatus === null ? BEFORE_FULFILLMENT.slice(0, 2) : BEFORE_FULFILLMENT;
  const isReturn = status === 'RETURN_INITIATED' || status === 'RETURNED';
  return [
    ...start,
    status === 'PARTIALLY_FULFILLED' ? 'PARTIALLY_FULFILLED' : 'FULFILLED',
    ...(isReturn ? (['RETURN_INITIATED', 'RETURNED'] as OrderStatus[]) : []),
  ];
}

// The step of the bar the order stands on. A cancelled order has no step of its own: one cancelled before anything
// left the store reads as the first step, one cancelled after as fulfilled
export function orderStatusStep({ status }: Pick<OrderData, 'status'>): OrderStatus {
  if (status === 'CANCELLED_BEFORE_FULFILLMENT') return 'UNFULFILLED';
  if (status === 'CANCELLED_AFTER_FULFILLMENT') return 'FULFILLED';
  return status;
}

// True for an order cancelled either way: before anything left the store, or after
export function isCancelled({ status }: Pick<OrderData, 'status'>): boolean {
  return status === 'CANCELLED_BEFORE_FULFILLMENT' || status === 'CANCELLED_AFTER_FULFILLMENT';
}
