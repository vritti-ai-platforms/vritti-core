export const ORDERS_KEY = ['commerce', 'orders'] as const;
export const ORDERS_TABLE_KEY = [...ORDERS_KEY, 'table'] as const;
export const ORDER_KEY = (id: string) => [...ORDERS_KEY, id] as const;
export const ORDER_COUNTS_KEY = (id: string) => [...ORDER_KEY(id), 'counts'] as const;
export const ORDER_TRANSPORT_DOCUMENT_KEY = (id: string) => [...ORDER_KEY(id), 'transport-document'] as const;
export const ORDER_DELIVERIES_KEY = (id: string) => [...ORDER_KEY(id), 'deliveries'] as const;
export const ORDER_PAYMENTS_KEY = (id: string) => [...ORDER_KEY(id), 'payments'] as const;
export const ORDER_PICK_LIST_KEY = (id: string) => [...ORDER_KEY(id), 'pick-list'] as const;
export const ORDER_NOT_PACKED_TABLE_KEY = (id: string) => [...ORDER_KEY(id), 'not-packed', 'table'] as const;
export const ORDER_SHIPPING_KEY = (id: string) => [...ORDER_KEY(id), 'shipping'] as const;
export const ORDER_SHIPPING_ESTIMATES_KEY = (id: string) => [...ORDER_SHIPPING_KEY(id), 'estimates'] as const;
export const ORDER_SHIPMENT_TRACKING_KEY = (id: string, shipmentId: string) =>
  [...ORDER_SHIPPING_KEY(id), 'shipments', shipmentId, 'tracking'] as const;
export const ORDER_PACKAGE_MATERIAL_CANDIDATES_TABLE_KEY = (id: string, packageId: string) =>
  [...ORDER_KEY(id), 'packages', packageId, 'material-candidates'] as const;
export const ORDER_MANUAL_PAYMENTS_KEY = (id: string) => [...ORDER_KEY(id), 'manual-payments'] as const;
