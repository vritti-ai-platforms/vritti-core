// Where a delivery stands at the site sending it, as commerce defines it
export const OUTBOUND_DELIVERY_STATUSES = [
  'WAITING',
  'PACKING',
  'PACKED',
  'READY_FOR_PICKUP',
  'SHIPPED',
  'CANCELLED',
] as const;
export type OutboundDeliveryStatusValue = (typeof OUTBOUND_DELIVERY_STATUSES)[number];

// What a delivery carries: a shop sale, stock to another of our sites in the same company, or to another of our companies
export const OUTBOUND_DELIVERY_KINDS = ['SALE', 'TRANSFER', 'INTERCOMPANY'] as const;

export const OUTBOUND_DELIVERY_SHIPMENT_STATUSES = [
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
] as const;
export type OutboundDeliveryShipmentStatusValue = (typeof OUTBOUND_DELIVERY_SHIPMENT_STATUSES)[number];

// Where a delivery stands on its way to whoever receives it, read from its status and shipment status together
export const OUTBOUND_DELIVERY_STEPS = [
  'WAITING',
  'PACKING',
  'READY_FOR_PICKUP',
  'IN_TRANSIT',
  'OUT_FOR_DELIVERY',
  'HANDED_OVER',
  'DELIVERED',
  'RETURNING',
  'RETURNED',
  'CANCELLED',
] as const;

// What staff can do to a delivery; commerce works out which of them it offers
export const OUTBOUND_DELIVERY_ACTIONS = [
  'START_PACKING',
  'UNDO_PICK_LIST',
  'MARK_PACKED',
  'UNDO_PACKING',
  'HAND_OVER',
  'SEND_OUT_FOR_DELIVERY',
  'MARK_DELIVERED',
  'MARK_DELIVERY_FAILED',
  'RETURN_TO_ORIGIN',
  'MARK_RETURN_RECEIVED',
  'MARK_LOST',
] as const;

export const UndoPackingStockModeValues = {
  KEEP: 'KEEP',
  MOVE: 'MOVE',
} as const;
export type UndoPackingStockMode = (typeof UndoPackingStockModeValues)[keyof typeof UndoPackingStockModeValues];
