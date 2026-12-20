export const OUTBOUND_DELIVERIES_KEY = ['commerce', 'outbound-deliveries'] as const;
export const OUTBOUND_DELIVERIES_TABLE_KEY = [...OUTBOUND_DELIVERIES_KEY, 'table'] as const;
export const OUTBOUND_DELIVERY_COUNTS_KEY = [...OUTBOUND_DELIVERIES_KEY, 'counts'] as const;
export const OUTBOUND_DELIVERY_KEY = (id: string) => [...OUTBOUND_DELIVERIES_KEY, id] as const;
export const OUTBOUND_DELIVERY_TRANSPORT_DOCUMENT_KEY = (id: string) =>
  [...OUTBOUND_DELIVERY_KEY(id), 'transport-document'] as const;
export const OUTBOUND_DELIVERY_PICK_LIST_KEY = (id: string) => [...OUTBOUND_DELIVERY_KEY(id), 'pick-list'] as const;
export const OUTBOUND_DELIVERY_NOT_PACKED_TABLE_KEY = (id: string) =>
  [...OUTBOUND_DELIVERY_KEY(id), 'not-packed', 'table'] as const;
export const OUTBOUND_DELIVERY_SHIPPING_KEY = (id: string) => [...OUTBOUND_DELIVERY_KEY(id), 'shipping'] as const;
export const OUTBOUND_DELIVERY_SHIPPING_ESTIMATES_KEY = (id: string) =>
  [...OUTBOUND_DELIVERY_SHIPPING_KEY(id), 'estimates'] as const;
export const OUTBOUND_DELIVERY_SHIPMENT_TRACKING_KEY = (id: string, shipmentId: string) =>
  [...OUTBOUND_DELIVERY_SHIPPING_KEY(id), 'shipments', shipmentId, 'tracking'] as const;
export const OUTBOUND_DELIVERY_PACKAGE_MATERIAL_CANDIDATES_TABLE_KEY = (id: string, packageId: string) =>
  [...OUTBOUND_DELIVERY_KEY(id), 'packages', packageId, 'material-candidates'] as const;
