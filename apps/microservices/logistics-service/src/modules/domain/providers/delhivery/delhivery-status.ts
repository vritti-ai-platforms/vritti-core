import { type ShipmentStatus, ShipmentStatusValues } from '@/db/schema';

// Delhivery reports a status together with its type: UD is a forward parcel on its way, DL a parcel that reached an
// end, RT one on its way back, CN a cancelled one and LT a lost one. Keyed as "TYPE:status". A pair left out says
// nothing about where a forward parcel stands (the reverse-pickup pairs), so the shipment keeps its status
const DELHIVERY_STATUS: Record<string, ShipmentStatus> = {
  'UD:manifested': ShipmentStatusValues.PICKUP_PENDING,
  'UD:not picked': ShipmentStatusValues.PICKUP_PENDING,
  'UD:in transit': ShipmentStatusValues.IN_TRANSIT,
  'UD:pending': ShipmentStatusValues.IN_TRANSIT,
  'UD:dispatched': ShipmentStatusValues.OUT_FOR_DELIVERY,
  'DL:delivered': ShipmentStatusValues.DELIVERED,
  'RT:in transit': ShipmentStatusValues.RETURNING,
  'RT:pending': ShipmentStatusValues.RETURNING,
  'RT:dispatched': ShipmentStatusValues.RETURNING,
  'DL:rto': ShipmentStatusValues.RETURNED,
  'CN:canceled': ShipmentStatusValues.CANCELLED,
  'CN:cancelled': ShipmentStatusValues.CANCELLED,
  'LT:lost': ShipmentStatusValues.LOST,
};

// Maps a Delhivery status type and status onto ours; null when the pair says nothing about where the parcel stands
export function mapDelhiveryStatus(statusType: string, status: string): ShipmentStatus | null {
  return DELHIVERY_STATUS[`${statusType.toUpperCase()}:${status.toLowerCase()}`] ?? null;
}

// Delhivery sends times as India's wall clock with no zone ("2019-01-09T17:10:42.767"); one that names its zone is
// read as given. Null when the text is not a time
export function parseDelhiveryTime(value: string): Date | null {
  const hasZone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(value);
  const parsed = new Date(hasZone ? value : `${value}+05:30`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}
