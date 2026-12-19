import axios from '@vritti/quantum-ui/axios';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type {
  AddOrderItemsVars,
  AddOrderPackageMaterialsVars,
  AddOrderPackageMaterialVars,
  ChangeOrderPickPayload,
  CreatedOrder,
  CreatedOrderItem,
  CreatedOrderManualPayment,
  CreatedOrderPackage,
  CreatedOrderPackageMaterial,
  CreateOrderManualPaymentVars,
  CreateOrderPackageVars,
  CreateOrderPayload,
  CreateOrderShipmentVars,
  DamagedOrderPick,
  DeleteOrderPackageVars,
  MaterialReturn,
  MoveOrderPackageVars,
  OrderCounts,
  OrderData,
  OrderDelivery,
  OrderDetail,
  OrderItemRef,
  OrderLabelsFileVars,
  OrderManualPayment,
  OrderManualPaymentRef,
  OrderNotPackedTableResponse,
  OrderPackageLocation,
  OrderPackageVars,
  OrderPayment,
  OrderPickList,
  OrderShipment,
  OrderShipmentLabelFileRef,
  OrderShipmentLabels,
  OrderShipmentRef,
  OrderShipmentStatus,
  OrderShipmentTracking,
  OrderShipping,
  OrderShippingEstimates,
  OrderStatus,
  OrdersTableResponse,
  OrderTransportDocument,
  PackageMaterialCandidatesTableResponse,
  RemoveOrderPackageMaterialVars,
  RestockParams,
  ReverseOrderDeliveryVars,
  SealOrderPackageVars,
  SetOrderPaymentStatusVars,
  SetOrderTransportDocumentVars,
  UndoOrderPackingVars,
  UndoOrderPickListVars,
  UnpackOrderPackageItemVars,
  UpdateOrderChargesVars,
  UpdateOrderItemVars,
  UpdateOrderManualPaymentVars,
  UpdateOrderPackageMaterialVars,
  VerifyOrderPickPayload,
} from '@/schemas/orders';

const ORDER_LABELS_FILE_TIMEOUT_MS = 5 * 60_000;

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
  damagedPicks?: DamagedOrderPick[];
  materialReturns?: MaterialReturn[];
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
  packageLocations?: OrderPackageLocation[];
  materialReturns?: MaterialReturn[];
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
  packageLocations,
}: {
  id: string;
  shipped: boolean;
  damagedPicks: DamagedOrderPick[];
  // Where the packed order waits for its courier, for an order that is shipped: one area for every package, or one
  // per package
  shippingLocationId?: string;
  packageLocations?: OrderPackageLocation[];
}): Promise<unknown> {
  return shipped
    ? updateOrderShipmentStatus({
        id,
        shipmentStatus: 'PICKUP_PENDING',
        damagedPicks,
        shippingLocationId,
        packageLocations,
      })
    : updateOrderStatus({ id, status: 'FULFILLED', damagedPicks });
}

// Sends an order in Packing in progress back to Unfulfilled, deleting its packages and freeing its stock
export function undoOrderPickList({ id, ...payload }: UndoOrderPickListVars): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`commerce-api/site/orders/${id}/undo/pick-list`, payload).then((r) => r.data);
}

// Sends an order in Shipment pending back to Packing in progress, keeping or moving its packed stock
export function undoOrderPacking({ id, ...payload }: UndoOrderPackingVars): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`commerce-api/site/orders/${id}/undo/packing`, payload).then((r) => r.data);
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

// Opens a new package for the order, from a packaging type or in the item's own packaging
export function createOrderPackage({
  id,
  ...payload
}: CreateOrderPackageVars): Promise<CreateResponse<CreatedOrderPackage>> {
  return axios
    .post<CreateResponse<CreatedOrderPackage>>(`commerce-api/site/orders/${id}/packages`, payload)
    .then((r) => r.data);
}

// Deletes an open, empty package; its material goes back to a storage location or is written off as wasted
export function deleteOrderPackage({
  id,
  packageId,
  restockLocationId,
}: DeleteOrderPackageVars): Promise<SuccessResponse> {
  return axios
    .delete<SuccessResponse>(`commerce-api/site/orders/${id}/packages/${packageId}`, {
      params: restockParams(restockLocationId),
    })
    .then((r) => r.data);
}

// Closes a package with its weight and, where it needs them, its sizes
export function sealOrderPackage({ id, packageId, ...payload }: SealOrderPackageVars): Promise<SuccessResponse> {
  return axios
    .post<SuccessResponse>(`commerce-api/site/orders/${id}/packages/${packageId}/seal`, payload)
    .then((r) => r.data);
}

// Opens a sealed package again, keeping its weight and sizes
export function reopenOrderPackage({ id, packageId }: OrderPackageVars): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`commerce-api/site/orders/${id}/packages/${packageId}/reopen`).then((r) => r.data);
}

// Moves a packed package, and the stock it holds, to another shipping area while it waits for its courier
export function moveOrderPackage({ id, packageId, ...payload }: MoveOrderPackageVars): Promise<SuccessResponse> {
  return axios
    .post<SuccessResponse>(`commerce-api/site/orders/${id}/packages/${packageId}/move`, payload)
    .then((r) => r.data);
}

// Adds packaging material to a package, taking it out of stock
export function addOrderPackageMaterial({
  id,
  packageId,
  ...payload
}: AddOrderPackageMaterialVars): Promise<CreateResponse<CreatedOrderPackageMaterial>> {
  return axios
    .post<CreateResponse<CreatedOrderPackageMaterial>>(
      `commerce-api/site/orders/${id}/packages/${packageId}/materials`,
      payload,
    )
    .then((r) => r.data);
}

// Fetches one page of the order's picks that still have stock to pack, in walking order
export function getOrderNotPackedTable(id: string): Promise<OrderNotPackedTableResponse> {
  return axios.get<OrderNotPackedTableResponse>(`commerce-api/site/orders/${id}/not-packed/table`).then((r) => r.data);
}

// Fetches one page of the packaging items a package can take, each with its free stock at the site
export function getPackageMaterialCandidatesTable(
  id: string,
  packageId: string,
): Promise<PackageMaterialCandidatesTableResponse> {
  return axios
    .get<PackageMaterialCandidatesTableResponse>(
      `commerce-api/site/orders/${id}/packages/${packageId}/materials/candidates/table`,
    )
    .then((r) => r.data);
}

// Adds several packaging materials to a package in one go, taking them out of stock; all are added or none
export function addOrderPackageMaterials({
  id,
  packageId,
  ...payload
}: AddOrderPackageMaterialsVars): Promise<SuccessResponse> {
  return axios
    .post<SuccessResponse>(`commerce-api/site/orders/${id}/packages/${packageId}/materials/bulk`, payload)
    .then((r) => r.data);
}

// Changes how much of one material a package uses; less puts the difference back at a storage location or wastes it
export function updateOrderPackageMaterial({
  id,
  packageId,
  materialId,
  ...payload
}: UpdateOrderPackageMaterialVars): Promise<SuccessResponse> {
  return axios
    .patch<SuccessResponse>(`commerce-api/site/orders/${id}/packages/${packageId}/materials/${materialId}`, payload)
    .then((r) => r.data);
}

// Takes one material out of a package; it goes back to a storage location or is written off as wasted
export function removeOrderPackageMaterial({
  id,
  packageId,
  materialId,
  restockLocationId,
}: RemoveOrderPackageMaterialVars): Promise<SuccessResponse> {
  return axios
    .delete<SuccessResponse>(`commerce-api/site/orders/${id}/packages/${packageId}/materials/${materialId}`, {
      params: restockParams(restockLocationId),
    })
    .then((r) => r.data);
}

// Takes packed stock back out of a package; its pick is no longer verified
export function unpackOrderPackageItem({
  id,
  packageId,
  packageItemId,
}: UnpackOrderPackageItemVars): Promise<SuccessResponse> {
  return axios
    .delete<SuccessResponse>(`commerce-api/site/orders/${id}/packages/${packageId}/items/${packageItemId}`)
    .then((r) => r.data);
}

export function setOrderTransportDocument({ id, ...payload }: SetOrderTransportDocumentVars): Promise<SuccessResponse> {
  return axios.put<SuccessResponse>(`commerce-api/site/orders/${id}/transport-document`, payload).then((r) => r.data);
}

export function getOrderTransportDocument(id: string): Promise<OrderTransportDocument | null> {
  return axios
    .get<OrderTransportDocument | null>(`commerce-api/site/orders/${id}/transport-document`, {
      showSuccessToast: false,
    })
    .then((r) => r.data);
}

export function reverseOrderDelivery({
  id,
  deliveryId,
  ...payload
}: ReverseOrderDeliveryVars): Promise<SuccessResponse> {
  return axios
    .post<SuccessResponse>(`commerce-api/site/orders/${id}/deliveries/${deliveryId}/reverse`, payload)
    .then((r) => r.data);
}

export function getOrderDeliveries(id: string): Promise<OrderDelivery[]> {
  return axios
    .get<OrderDelivery[]>(`commerce-api/site/orders/${id}/deliveries`, { showSuccessToast: false })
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

// What each of the site's couriers would charge to carry the order's sealed packages
export function getOrderShippingEstimates(id: string): Promise<OrderShippingEstimates> {
  return axios
    .get<OrderShippingEstimates>(`commerce-api/site/orders/${id}/shipping/estimates`, { showSuccessToast: false })
    .then((r) => r.data);
}

// Books the order's sealed packages with the chosen courier, the body that courier's own
export function createOrderShipment({ id, provider, data }: CreateOrderShipmentVars): Promise<OrderShipment> {
  return axios
    .post<OrderShipment>(`commerce-api/site/orders/${id}/shipments/${provider}`, data, { showSuccessToast: false })
    .then((r) => r.data);
}

// Cancels the order's parcel at its courier before pickup
export function cancelOrderShipment({ id, shipmentId }: { id: string; shipmentId: string }): Promise<OrderShipment> {
  return axios.post<OrderShipment>(`commerce-api/site/orders/${id}/shipments/${shipmentId}/cancel`).then((r) => r.data);
}

// Asks the courier where the shipment's packages stand now; its answer can move the order along
export function getOrderShipmentTracking(id: string, shipmentId: string): Promise<OrderShipmentTracking> {
  return axios
    .get<OrderShipmentTracking>(`commerce-api/site/orders/${id}/shipments/${shipmentId}/tracking`)
    .then((r) => r.data);
}

// Fetches the printable label of each of the shipment's packages, as links from its courier
export function getOrderShipmentLabels({ id, shipmentId }: OrderShipmentRef): Promise<OrderShipmentLabels> {
  return axios
    .get<OrderShipmentLabels>(`commerce-api/site/orders/${id}/shipments/${shipmentId}/labels`)
    .then((r) => r.data);
}

// Fetches one package's label as a PDF file, read from its courier through the server
export function getOrderShipmentLabelFile({ id, shipmentId, sequence }: OrderShipmentLabelFileRef): Promise<Blob> {
  return axios
    .get<Blob>(`commerce-api/site/orders/${id}/shipments/${shipmentId}/labels/${sequence}/file`, {
      responseType: 'blob',
    })
    .then((r) => r.data);
}

// Fetches the labels of several orders as one PDF, read from their couriers through the server. The server asks the
// couriers one order at a time and waits out their rate limits, so a long list can run past the usual timeout
export function getOrderLabelsFile(data: OrderLabelsFileVars): Promise<Blob> {
  return axios
    .post<Blob>('commerce-api/site/orders/labels/file', data, {
      responseType: 'blob',
      timeout: ORDER_LABELS_FILE_TIMEOUT_MS,
    })
    .then((r) => r.data);
}

// The restock choice as query params: back to a storage location, or written off as wasted when there is none
function restockParams(restockLocationId: string | null): RestockParams {
  return restockLocationId ? { restockLocationId } : { wasted: true };
}
