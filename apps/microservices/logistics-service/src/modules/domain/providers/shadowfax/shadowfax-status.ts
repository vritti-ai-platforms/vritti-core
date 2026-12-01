import { type ShipmentStatus, ShipmentStatusValues } from '@/db/schema';

// Shadowfax's status codes and where each one puts the parcel. A code left out says nothing about where the parcel
// stands (a pincode change, a paused pickup), so the shipment keeps its status
const SHADOWFAX_STATUS: Record<string, ShipmentStatus> = {
  new: ShipmentStatusValues.PICKUP_PENDING,
  assigned_for_pickup: ShipmentStatusValues.PICKUP_PENDING,
  assigned_for_seller_pickup: ShipmentStatusValues.PICKUP_PENDING,
  ofp: ShipmentStatusValues.PICKUP_PENDING,
  picked: ShipmentStatusValues.IN_TRANSIT,
  received_from_client_warehouse: ShipmentStatusValues.IN_TRANSIT,
  recd_at_rev_hub: ShipmentStatusValues.IN_TRANSIT,
  recd_at_fwd_hub: ShipmentStatusValues.IN_TRANSIT,
  recd_at_fwd_dc: ShipmentStatusValues.IN_TRANSIT,
  assigned_for_delivery: ShipmentStatusValues.IN_TRANSIT,
  ofd: ShipmentStatusValues.OUT_FOR_DELIVERY,
  delivered: ShipmentStatusValues.DELIVERED,
  cid: ShipmentStatusValues.DELIVERY_FAILED,
  nc: ShipmentStatusValues.DELIVERY_FAILED,
  na: ShipmentStatusValues.DELIVERY_FAILED,
  on_hold: ShipmentStatusValues.DELIVERY_FAILED,
  reopen_ndr: ShipmentStatusValues.IN_TRANSIT,
  rts: ShipmentStatusValues.RETURNING,
  rts_in_process: ShipmentStatusValues.RETURNING,
  rts_nd: ShipmentStatusValues.RETURNING,
  rto: ShipmentStatusValues.RETURNING,
  rto_nd: ShipmentStatusValues.RETURNING,
  rts_d: ShipmentStatusValues.RETURNED,
  rto_d: ShipmentStatusValues.RETURNED,
  cancelled_by_customer: ShipmentStatusValues.CANCELLED,
  lost: ShipmentStatusValues.LOST,
};

// Maps a Shadowfax status code onto ours; null when the code says nothing about where the parcel stands
export function mapShadowfaxStatus(code: string): ShipmentStatus | null {
  return SHADOWFAX_STATUS[code] ?? null;
}

// The code for a status given only by its wording ("Out For Delivery"), when it reads as one of the codes above
export function shadowfaxCodeFromText(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
}
