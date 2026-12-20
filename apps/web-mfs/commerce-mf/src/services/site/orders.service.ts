import axios from '@vritti/quantum-ui/axios';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type {
  AddOrderItemsVars,
  CreatedOrder,
  CreatedOrderItem,
  CreatedOrderManualPayment,
  CreateOrderManualPaymentVars,
  CreateOrderPayload,
  OrderCounts,
  OrderData,
  OrderDetail,
  OrderItemRef,
  OrderManualPayment,
  OrderManualPaymentRef,
  OrderOutboundDelivery,
  OrderPayment,
  OrderStatus,
  OrdersTableResponse,
  SetOrderPaymentStatusVars,
  UpdateOrderChargesVars,
  UpdateOrderItemVars,
  UpdateOrderManualPaymentVars,
} from '@/schemas/orders';
import type { DamagedOutboundDeliveryPick, MaterialReturn } from '@/schemas/outbound-deliveries';

export function getOrdersTable(): Promise<OrdersTableResponse> {
  return axios
    .get<OrdersTableResponse>('commerce-api/site/orders/table', { showSuccessToast: false })
    .then((r) => r.data);
}

// Opens an order staff take for a customer, with no items yet
export function createOrder(data: CreateOrderPayload): Promise<CreateResponse<CreatedOrder>> {
  return axios.post<CreateResponse<CreatedOrder>>('commerce-api/site/orders', data).then((r) => r.data);
}

// Adds inventory items the site carries to an order staff placed, all of them or none
export function addOrderItems({ id, items }: AddOrderItemsVars): Promise<CreateResponse<CreatedOrderItem[]>> {
  return axios
    .post<CreateResponse<CreatedOrderItem[]>>(`commerce-api/site/orders/${id}/items`, { items })
    .then((r) => r.data);
}

// Changes the quantity, price and tax rate of one line of an order staff placed
export function updateOrderItem({ id, itemId, ...payload }: UpdateOrderItemVars): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`commerce-api/site/orders/${id}/items/${itemId}`, payload).then((r) => r.data);
}

// Removes one line of an order staff placed
export function removeOrderItem({ id, itemId }: OrderItemRef): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`commerce-api/site/orders/${id}/items/${itemId}`).then((r) => r.data);
}

// Sets the delivery charge and discount of an order staff placed
export function updateOrderCharges({ id, ...payload }: UpdateOrderChargesVars): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`commerce-api/site/orders/${id}/charges`, payload).then((r) => r.data);
}

// Sets where the order's money stands, as staff say
export function setOrderPaymentStatus({ id, paymentStatus }: SetOrderPaymentStatusVars): Promise<SuccessResponse> {
  return axios
    .post<SuccessResponse>(`commerce-api/site/orders/${id}/payment-status`, { paymentStatus })
    .then((r) => r.data);
}

// Lists the payments staff recorded against the order by hand, latest first
export function getOrderManualPayments(id: string): Promise<OrderManualPayment[]> {
  return axios.get<OrderManualPayment[]>(`commerce-api/site/orders/${id}/manual-payments`).then((r) => r.data);
}

// Records a payment staff took for the order outside any gateway
export function createOrderManualPayment({
  id,
  ...payload
}: CreateOrderManualPaymentVars): Promise<CreateResponse<CreatedOrderManualPayment>> {
  return axios
    .post<CreateResponse<CreatedOrderManualPayment>>(`commerce-api/site/orders/${id}/manual-payments`, payload)
    .then((r) => r.data);
}

// Changes a payment recorded against the order
export function updateOrderManualPayment({
  id,
  paymentId,
  ...payload
}: UpdateOrderManualPaymentVars): Promise<SuccessResponse> {
  return axios
    .patch<SuccessResponse>(`commerce-api/site/orders/${id}/manual-payments/${paymentId}`, payload)
    .then((r) => r.data);
}

// Deletes a payment recorded against the order
export function deleteOrderManualPayment({ id, paymentId }: OrderManualPaymentRef): Promise<SuccessResponse> {
  return axios
    .delete<SuccessResponse>(`commerce-api/site/orders/${id}/manual-payments/${paymentId}`)
    .then((r) => r.data);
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
  damagedPicks?: DamagedOutboundDeliveryPick[];
  materialReturns?: MaterialReturn[];
}): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`commerce-api/site/orders/${id}/status`, payload).then((r) => r.data);
}

export function holdOrder({ id, reason }: { id: string; reason: string }): Promise<OrderData> {
  return axios.post<OrderData>(`commerce-api/site/orders/${id}/hold`, { reason }).then((r) => r.data);
}

export function releaseOrderHold({ id }: { id: string }): Promise<OrderData> {
  return axios.post<OrderData>(`commerce-api/site/orders/${id}/hold/release`).then((r) => r.data);
}

export function getOrderOutboundDeliveries(id: string): Promise<OrderOutboundDelivery[]> {
  return axios
    .get<OrderOutboundDelivery[]>(`commerce-api/site/orders/${id}/deliveries`, { showSuccessToast: false })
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
