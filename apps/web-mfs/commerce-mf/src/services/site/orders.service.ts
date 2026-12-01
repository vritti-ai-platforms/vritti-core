import axios from '@vritti/quantum-ui/axios';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type {
  ChangeOrderPickPayload,
  CreateOrderShipmentPayload,
  DamagedOrderPick,
  OrderAddress,
  OrderCounts,
  OrderData,
  OrderDetail,
  OrderPayment,
  OrderPickList,
  OrderShipment,
  OrderShipmentStatus,
  OrderShipping,
  OrderShippingEstimates,
  OrderStatus,
  OrdersTableResponse,
  VerifyOrderPickPayload,
} from '@/schemas/orders';

export interface CreateOrderPayload {
  type: string;
  channel: string;
  customerId?: string;
  customerName?: string;
  customerPhone?: string;
  shipmentAddress?: OrderAddress;
  notes?: string;
  serviceCharge?: number;
  deliveryCharge?: number;
  discountAmount?: number;
  items?: {
    offeringVariantId: string;
    quantity: number;
    notes?: string;
  }[];
}

export function getOrdersTable(): Promise<OrdersTableResponse> {
  return axios
    .get<OrdersTableResponse>('commerce-api/site/orders/table', { showSuccessToast: false })
    .then((r) => r.data);
}

export function createOrder(data: CreateOrderPayload): Promise<OrderData> {
  return axios.post<OrderData>('commerce-api/site/orders', data).then((r) => r.data);
}

export function getOrder(id: string): Promise<OrderDetail> {
  return axios.get<OrderDetail>(`commerce-api/site/orders/${id}`, { showSuccessToast: false }).then((r) => r.data);
}

// Fetches how many items and payments an order has, one per tab
export function getOrderCounts(id: string): Promise<OrderCounts> {
  return axios
    .get<OrderCounts>(`commerce-api/site/orders/${id}/counts`, { showSuccessToast: false })
    .then((r) => r.data);
}

export function updateOrderStatus({
  id,
  ...payload
}: {
  id: string;
  status: OrderStatus;
  damagedPicks?: DamagedOrderPick[];
}): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`commerce-api/site/orders/${id}/status`, payload).then((r) => r.data);
}

// Moves the order's shipment to its next shipment status; the order follows it
export function updateOrderShipmentStatus({
  id,
  ...payload
}: {
  id: string;
  shipmentStatus: OrderShipmentStatus;
  damagedPicks?: DamagedOrderPick[];
  shippingLocationId?: string;
}): Promise<OrderData> {
  return axios.post<OrderData>(`commerce-api/site/orders/${id}/shipment-status`, payload).then((r) => r.data);
}

export function holdOrder({ id, reason }: { id: string; reason: string }): Promise<OrderData> {
  return axios.post<OrderData>(`commerce-api/site/orders/${id}/hold`, { reason }).then((r) => r.data);
}

export function releaseOrderHold({ id }: { id: string }): Promise<OrderData> {
  return axios.post<OrderData>(`commerce-api/site/orders/${id}/hold/release`).then((r) => r.data);
}

// Ends the order's packing with some picks unverified: those named damaged are written off, the rest go back to
// stock. A shipped order moves through its shipment status, an order nobody ships through its own
export function completeOrderPacking({
  id,
  shipped,
  damagedPicks,
  shippingLocationId,
}: {
  id: string;
  shipped: boolean;
  damagedPicks: DamagedOrderPick[];
  // Where the packed order waits for its courier, for an order that is shipped
  shippingLocationId?: string;
}): Promise<unknown> {
  return shipped
    ? updateOrderShipmentStatus({ id, shipmentStatus: 'PICKUP_PENDING', damagedPicks, shippingLocationId })
    : updateOrderStatus({ id, status: 'FULFILLED', damagedPicks });
}

// What to pick for the order and where each item is stored
export function getOrderPickList(id: string): Promise<OrderPickList> {
  return axios
    .get<OrderPickList>(`commerce-api/site/orders/${id}/pick-list`, { showSuccessToast: false })
    .then((r) => r.data);
}

// Moves one pick of the order to other stock of the same item; answers with the pick list as it now reads
export function changeOrderPick({
  id,
  allocationId,
  ...payload
}: { id: string; allocationId: string } & ChangeOrderPickPayload): Promise<OrderPickList> {
  return axios
    .post<OrderPickList>(`commerce-api/site/orders/${id}/allocations/${allocationId}/change`, payload)
    .then((r) => r.data);
}

// Marks one pick of the order checked: by the code scanned off the stock, or by naming the pick
export function verifyOrderPick({ id, ...payload }: { id: string } & VerifyOrderPickPayload): Promise<OrderPickList> {
  return axios.post<OrderPickList>(`commerce-api/site/orders/${id}/allocations/verify`, payload).then((r) => r.data);
}

// Takes back the check of one pick of the order
export function unverifyOrderPick({ id, allocationId }: { id: string; allocationId: string }): Promise<OrderPickList> {
  return axios
    .post<OrderPickList>(`commerce-api/site/orders/${id}/allocations/${allocationId}/unverify`)
    .then((r) => r.data);
}

// Holds packaging material for the order while it is packed; answers with the pick list as it now reads
export function addOrderPackaging({
  id,
  ...payload
}: {
  id: string;
  inventoryItemId: string;
  quantity: number;
}): Promise<OrderPickList> {
  return axios.post<OrderPickList>(`commerce-api/site/orders/${id}/packaging`, payload).then((r) => r.data);
}

// Gives up packaging material held for the order
export function removeOrderPackaging({
  id,
  allocationId,
}: {
  id: string;
  allocationId: string;
}): Promise<OrderPickList> {
  return axios
    .post<OrderPickList>(`commerce-api/site/orders/${id}/packaging/${allocationId}/remove`)
    .then((r) => r.data);
}

export function getOrderPayments(id: string): Promise<OrderPayment[]> {
  return axios
    .get<OrderPayment[]>(`commerce-api/site/orders/${id}/payments`, { showSuccessToast: false })
    .then((r) => r.data);
}

export function refundOrderPayment({
  id,
  paymentIntentId,
}: {
  id: string;
  paymentIntentId: string;
}): Promise<SuccessResponse> {
  return axios
    .post<SuccessResponse>(`commerce-api/site/orders/${id}/payments/${paymentIntentId}/refund`)
    .then((r) => r.data);
}

// Asks the gateway where a pending refund stands; the answer's message says what it found
export function checkOrderPaymentRefund({
  id,
  paymentIntentId,
}: {
  id: string;
  paymentIntentId: string;
}): Promise<SuccessResponse> {
  return axios
    .post<SuccessResponse>(`commerce-api/site/orders/${id}/payments/${paymentIntentId}/refund/check`)
    .then((r) => r.data);
}

// The site's couriers, where the parcel is collected from, and the order's shipments so far
export function getOrderShipping(id: string): Promise<OrderShipping> {
  return axios
    .get<OrderShipping>(`commerce-api/site/orders/${id}/shipping`, { showSuccessToast: false })
    .then((r) => r.data);
}

// What each of the site's couriers would charge to carry the order at the given weight
export function getOrderShippingEstimates(id: string, weightGrams?: number): Promise<OrderShippingEstimates> {
  return axios
    .get<OrderShippingEstimates>(`commerce-api/site/orders/${id}/shipping/estimates`, {
      params: weightGrams ? { weightGrams } : undefined,
      showSuccessToast: false,
    })
    .then((r) => r.data);
}

// Books the order's parcel with a courier; a refusal comes back as a shipment with its reason
export function createOrderShipment({
  id,
  data,
}: {
  id: string;
  data: CreateOrderShipmentPayload;
}): Promise<OrderShipment> {
  return axios
    .post<OrderShipment>(`commerce-api/site/orders/${id}/shipments`, data, { showSuccessToast: false })
    .then((r) => r.data);
}

// Cancels the order's parcel at its courier before pickup
export function cancelOrderShipment({ id, shipmentId }: { id: string; shipmentId: string }): Promise<OrderShipment> {
  return axios.post<OrderShipment>(`commerce-api/site/orders/${id}/shipments/${shipmentId}/cancel`).then((r) => r.data);
}
