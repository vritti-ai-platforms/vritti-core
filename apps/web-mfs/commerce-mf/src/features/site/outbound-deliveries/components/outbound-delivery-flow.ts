import { SITE_OUTBOUND_DELIVERIES } from '@vritti/commerce-permissions/outbound-deliveries';
import {
  type OutboundDeliveryAction,
  type OutboundDeliveryData,
  type OutboundDeliveryShipmentStatus,
  type OutboundDeliveryStatus,
  OutboundDeliveryStatusValues,
} from '@/schemas/outbound-deliveries';

export interface OutboundDeliveryActionConfig {
  label: string;
  // What the confirmation tells staff before the action runs
  description: string;
  // The status the action moves: the delivery's, or its shipment's
  status?: OutboundDeliveryStatus;
  shipmentStatus?: OutboundDeliveryShipmentStatus;
  // primary is the step forward; secondary a side step; destructive ends something
  tone: 'primary' | 'secondary' | 'destructive';
  permission?: string;
}

export const OUTBOUND_DELIVERY_UNDO_ACTIONS: OutboundDeliveryAction[] = ['UNDO_PICK_LIST', 'UNDO_PACKING'];

// The steps staff take on a delivery, as buttons
export const OUTBOUND_DELIVERY_STEP_ACTIONS: Record<OutboundDeliveryAction, OutboundDeliveryActionConfig> = {
  START_PACKING: {
    label: 'Generate Pick List',
    description: 'Stock still missing is set aside where there is any, and the outbound delivery moves to Packing.',
    status: 'PACKING',
    tone: 'primary',
  },
  UNDO_PICK_LIST: {
    label: 'Back to Waiting',
    description:
      'The outbound delivery moves back to Waiting. Its packages are deleted and the stock set aside for it is freed.',
    tone: 'secondary',
    permission: SITE_OUTBOUND_DELIVERIES.undoPickList,
  },
  MARK_PACKED: {
    label: 'Complete Packing',
    description: 'The picked items move to the shipping location. The outbound delivery moves to Create Shipment.',
    shipmentStatus: 'PICKUP_PENDING',
    tone: 'primary',
  },
  UNDO_PACKING: {
    label: 'Reopen Packing',
    description:
      'The outbound delivery moves back to Packing. Its packages stay as they are and can be reopened one by one.',
    tone: 'secondary',
    permission: SITE_OUTBOUND_DELIVERIES.undoPacking,
  },
  HAND_OVER: {
    label: 'Hand Over',
    description: 'The outbound delivery leaves the store and its items are taken out of stock.',
    status: 'SHIPPED',
    shipmentStatus: 'IN_TRANSIT',
    tone: 'primary',
  },
  SEND_OUT_FOR_DELIVERY: {
    label: 'Out for Delivery',
    description: 'The courier is on the way to the receiver.',
    shipmentStatus: 'OUT_FOR_DELIVERY',
    tone: 'primary',
  },
  MARK_DELIVERED: {
    label: 'Mark Delivered',
    description: 'The receiver has the outbound delivery. An amount due on delivery is marked collected.',
    shipmentStatus: 'DELIVERED',
    tone: 'primary',
  },
  MARK_DELIVERY_FAILED: {
    label: 'Delivery Failed',
    description:
      'The courier could not hand the outbound delivery over. It can be sent out again, or back to the store.',
    shipmentStatus: 'DELIVERY_FAILED',
    tone: 'destructive',
  },
  RETURN_TO_ORIGIN: {
    label: 'Return to Store',
    description: 'The courier brings the outbound delivery back. It is marked as returning.',
    shipmentStatus: 'RETURNING',
    tone: 'primary',
  },
  MARK_RETURN_RECEIVED: {
    label: 'Return Received',
    description: 'The store has the outbound delivery back. It is marked returned.',
    shipmentStatus: 'RETURNED',
    tone: 'primary',
  },
  MARK_LOST: {
    label: 'Mark Lost',
    description: 'The shipment is lost. Decide the refund with the receiver.',
    shipmentStatus: 'LOST',
    tone: 'destructive',
  },
};

// The statuses the delivery walks, in order, as the steps of its bar. One nobody ships skips the two shipment steps
export function outboundDeliveryStatusSteps({
  shipmentStatus,
}: Pick<OutboundDeliveryData, 'shipmentStatus'>): OutboundDeliveryStatus[] {
  if (shipmentStatus === null) {
    return [
      OutboundDeliveryStatusValues.WAITING,
      OutboundDeliveryStatusValues.PACKING,
      OutboundDeliveryStatusValues.SHIPPED,
    ];
  }
  return [
    OutboundDeliveryStatusValues.WAITING,
    OutboundDeliveryStatusValues.PACKING,
    OutboundDeliveryStatusValues.PACKED,
    OutboundDeliveryStatusValues.READY_FOR_PICKUP,
    OutboundDeliveryStatusValues.SHIPPED,
  ];
}

// The step of the bar the delivery stands on. A cancelled delivery reads as the first step
export function outboundDeliveryStatusStep({ status }: Pick<OutboundDeliveryData, 'status'>): OutboundDeliveryStatus {
  return status === OutboundDeliveryStatusValues.CANCELLED ? OutboundDeliveryStatusValues.WAITING : status;
}
