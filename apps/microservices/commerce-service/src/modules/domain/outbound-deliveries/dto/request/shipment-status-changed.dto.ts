export interface ShipmentStatusChangedDto {
  shipmentId: string;
  reference: { type: string; id: string };
  targetId: string | null;
  siteId: string | null;
  status: string;
  occurredAt: string;
}
