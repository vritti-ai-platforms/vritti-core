import axios from '@vritti/quantum-ui/axios';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type {
  AddPurchaseOrderDeliveryCostVars,
  PurchaseOrderDeliveryCostRef,
  PurchaseOrderDeliveryCosts,
  SetDeliveryCostReceiptPayeeVars,
  UpdatePurchaseOrderDeliveryCostVars,
} from '@/schemas/delivery-costs';
import type { GoodsReceiptsTableResponse } from '@/schemas/goods-receipts';
import type { InboundDeliveriesTableResponse } from '@/schemas/inbound-deliveries';
import type {
  AddPurchaseOrderItemPayload,
  ChangePurchaseOrderExchangeRatePayload,
  ChangePurchaseOrderSupplierPayload,
  CreatedPurchaseOrderItem,
  CreatePurchaseOrderPayload,
  PurchaseOrderCounts,
  PurchaseOrderData,
  PurchaseOrderDetail,
  PurchaseOrderItemDefaults,
  PurchaseOrderItemRef,
  PurchaseOrderItemsTableResponse,
  PurchaseOrderProblemsResponse,
  PurchaseOrderScheduleLine,
  PurchaseOrderScheduleLineRef,
  PurchaseOrderSupplyCost,
  PurchaseOrdersTableResponse,
  RejectPurchaseOrderPayload,
  SendPurchaseOrderEmailPayload,
  SetPurchaseOrderConversionRatePayload,
  SetPurchaseOrderItemControlsPayload,
  UpdatePurchaseOrderItemPayload,
  UpdatePurchaseOrderNotesPayload,
  UpdatePurchaseOrderSupplierContactPayload,
  UpdatePurchaseOrderTaxDatePayload,
} from '@/schemas/purchase-orders';

// Fetches the purchase orders of the legal entity's sites for the data table, narrowed by the table's saved context
export function getPurchaseOrdersTable(): Promise<PurchaseOrdersTableResponse> {
  return axios.get<PurchaseOrdersTableResponse>('commerce-api/le/purchase-orders/table').then((r) => r.data);
}

// Creates a purchase order at one of the legal entity's sites
export function createPurchaseOrder(data: CreatePurchaseOrderPayload): Promise<CreateResponse<PurchaseOrderData>> {
  return axios.post<CreateResponse<PurchaseOrderData>>('commerce-api/le/purchase-orders', data).then((r) => r.data);
}

// Fetches one purchase order
export function getPurchaseOrder(id: string): Promise<PurchaseOrderDetail> {
  return axios.get<PurchaseOrderDetail>(`commerce-api/le/purchase-orders/${id}`).then((r) => r.data);
}

// Fetches how many lines a purchase order has and how many deliveries, receipts and invoices are on them, one per tab
export function getPurchaseOrderCounts(id: string): Promise<PurchaseOrderCounts> {
  return axios.get<PurchaseOrderCounts>(`commerce-api/le/purchase-orders/${id}/counts`).then((r) => r.data);
}

// Fetches what a new line of an item starts with on a purchase order: the supplier's unit, price, scheme and delivery
export function getPurchaseOrderItemDefaults(
  id: string,
  inventoryItemId: string,
  uomId?: string,
  mrpId?: string | null,
): Promise<PurchaseOrderItemDefaults> {
  return axios
    .get<PurchaseOrderItemDefaults>(`commerce-api/le/purchase-orders/${id}/items/defaults`, {
      params: { inventoryItemId, uomId, mrpId: mrpId ?? undefined },
    })
    .then((r) => r.data);
}

// Fetches the inventory items ordered on a purchase order
export function getPurchaseOrderItemIds(id: string): Promise<string[]> {
  return axios.get<string[]>(`commerce-api/le/purchase-orders/${id}/items/ids`).then((r) => r.data);
}

// Fetches a purchase order's lines for the data table
export function getPurchaseOrderItemsTable(id: string): Promise<PurchaseOrderItemsTableResponse> {
  return axios
    .get<PurchaseOrderItemsTableResponse>(`commerce-api/le/purchase-orders/${id}/items/table`)
    .then((r) => r.data);
}

// Fetches the inbound deliveries carrying a line of a purchase order for the data table
export function getPurchaseOrderInboundDeliveriesTable(id: string): Promise<InboundDeliveriesTableResponse> {
  return axios
    .get<InboundDeliveriesTableResponse>(`commerce-api/le/purchase-orders/${id}/inbound-deliveries/table`)
    .then((r) => r.data);
}

// Fetches the goods receipts counted against a purchase order for the data table
export function getPurchaseOrderGoodsReceiptsTable(id: string): Promise<GoodsReceiptsTableResponse> {
  return axios
    .get<GoodsReceiptsTableResponse>(`commerce-api/le/purchase-orders/${id}/goods-receipts/table`)
    .then((r) => r.data);
}

// Fetches what the system has flagged on a purchase order's receipts and invoices, by line and for the whole order
export function getPurchaseOrderProblems(id: string): Promise<PurchaseOrderProblemsResponse> {
  return axios.get<PurchaseOrderProblemsResponse>(`commerce-api/le/purchase-orders/${id}/problems`).then((r) => r.data);
}

// Fetches what a purchase order's goods cost the site of ours that supplies them when no invoice follows
export function getPurchaseOrderSupplyCost(id: string): Promise<PurchaseOrderSupplyCost> {
  return axios.get<PurchaseOrderSupplyCost>(`commerce-api/le/purchase-orders/${id}/supply-cost`).then((r) => r.data);
}

// Downloads the purchase order as a PDF
export function downloadPurchaseOrderPdf(id: string): Promise<Blob> {
  return axios.get<Blob>(`commerce-api/le/purchase-orders/${id}/pdf`, { responseType: 'blob' }).then((r) => r.data);
}

// Adds a line to a purchase order
export function addPurchaseOrderItem({
  id,
  ...data
}: AddPurchaseOrderItemPayload): Promise<CreateResponse<CreatedPurchaseOrderItem>> {
  return axios
    .post<CreateResponse<CreatedPurchaseOrderItem>>(`commerce-api/le/purchase-orders/${id}/items`, data)
    .then((r) => r.data);
}

// Updates a line of a purchase order
export function updatePurchaseOrderItem({
  id,
  itemId,
  ...data
}: UpdatePurchaseOrderItemPayload): Promise<SuccessResponse> {
  return axios
    .patch<SuccessResponse>(`commerce-api/le/purchase-orders/${id}/items/${itemId}`, data)
    .then((r) => r.data);
}

// Changes how a line of a purchase order is delivered and invoiced
export function setPurchaseOrderItemControls({
  id,
  itemId,
  ...data
}: SetPurchaseOrderItemControlsPayload): Promise<SuccessResponse> {
  return axios
    .patch<SuccessResponse>(`commerce-api/le/purchase-orders/${id}/items/${itemId}/controls`, data)
    .then((r) => r.data);
}

// Removes a line from a purchase order
export function removePurchaseOrderItem({ id, itemId }: PurchaseOrderItemRef): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`commerce-api/le/purchase-orders/${id}/items/${itemId}`).then((r) => r.data);
}

// Fetches the schedule lines of a purchase order line with their purchases and fill
export function getPurchaseOrderScheduleLines({
  id,
  itemId,
}: PurchaseOrderItemRef): Promise<PurchaseOrderScheduleLine[]> {
  return axios
    .get<PurchaseOrderScheduleLine[]>(`commerce-api/le/purchase-orders/${id}/items/${itemId}/schedule-lines`)
    .then((r) => r.data);
}

// Takes a schedule line off a draft purchase order, returning its quantity to its purchase
export function removePurchaseOrderScheduleLine({
  id,
  itemId,
  scheduleLineId,
}: PurchaseOrderScheduleLineRef): Promise<SuccessResponse> {
  return axios
    .delete<SuccessResponse>(`commerce-api/le/purchase-orders/${id}/items/${itemId}/schedule-lines/${scheduleLineId}`)
    .then((r) => r.data);
}

// Cancels what a schedule line of a purchase order past its draft still has open
export function cancelPurchaseOrderScheduleLine({
  id,
  itemId,
  scheduleLineId,
}: PurchaseOrderScheduleLineRef): Promise<SuccessResponse> {
  return axios
    .post<SuccessResponse>(
      `commerce-api/le/purchase-orders/${id}/items/${itemId}/schedule-lines/${scheduleLineId}/cancel`,
    )
    .then((r) => r.data);
}

// Updates a purchase order's notes
export function updatePurchaseOrderNotes({ id, notes }: UpdatePurchaseOrderNotesPayload): Promise<SuccessResponse> {
  return axios
    .patch<SuccessResponse>(`commerce-api/le/purchase-orders/${id}/notes`, { notes: notes || null })
    .then((r) => r.data);
}

// Changes whom and where a draft purchase order goes to: each record given (null clears it) replaces the text the order
// keeps; those left out stay as they are
export function updatePurchaseOrderSupplierContact({
  id,
  ...data
}: UpdatePurchaseOrderSupplierContactPayload): Promise<SuccessResponse> {
  return axios
    .patch<SuccessResponse>(`commerce-api/le/purchase-orders/${id}/supplier-contact`, data)
    .then((r) => r.data);
}

// Sets a purchase order's tax date; the lines that follow it move with it
export function updatePurchaseOrderTaxDate({
  id,
  taxDate,
}: UpdatePurchaseOrderTaxDatePayload): Promise<SuccessResponse> {
  return axios
    .patch<SuccessResponse>(`commerce-api/le/purchase-orders/${id}/tax-date`, { taxDate })
    .then((r) => r.data);
}

// Moves a draft purchase order to another supplier
export function changePurchaseOrderSupplier({
  id,
  ...data
}: ChangePurchaseOrderSupplierPayload): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`commerce-api/le/purchase-orders/${id}/supplier`, data).then((r) => r.data);
}

// Changes the rate of a purchase order in another currency than the legal entity's
export function changePurchaseOrderExchangeRate({
  id,
  exchangeRate,
}: ChangePurchaseOrderExchangeRatePayload): Promise<SuccessResponse> {
  return axios
    .patch<SuccessResponse>(`commerce-api/le/purchase-orders/${id}/exchange-rate`, { exchangeRate })
    .then((r) => r.data);
}

// Sets how much 1 unit of another of the supplier's currencies is in the PO currency; lines in it are converted again
export function setPurchaseOrderConversionRate({
  id,
  ...data
}: SetPurchaseOrderConversionRatePayload): Promise<SuccessResponse> {
  return axios
    .patch<SuccessResponse>(`commerce-api/le/purchase-orders/${id}/conversion-rates`, data)
    .then((r) => r.data);
}

// Closes a purchase order short — no further receipts expected
export function completePurchaseOrderDelivery(id: string): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`commerce-api/le/purchase-orders/${id}/complete-delivery`).then((r) => r.data);
}

// Confirms a purchase order its supplier has accepted
export function confirmPurchaseOrder(id: string): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`commerce-api/le/purchase-orders/${id}/confirm`).then((r) => r.data);
}

// Cancels a purchase order nothing is received against
export function cancelPurchaseOrder(id: string): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`commerce-api/le/purchase-orders/${id}/cancel`).then((r) => r.data);
}

// Sends a draft purchase order, for approval first when its supplier's enrollment asks for it, or an approved one
export function sendPurchaseOrder(id: string): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`commerce-api/le/purchase-orders/${id}/send`).then((r) => r.data);
}

// Approves a purchase order waiting for approval
export function approvePurchaseOrder(id: string): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`commerce-api/le/purchase-orders/${id}/approve`).then((r) => r.data);
}

// Rejects a purchase order waiting for approval back to draft with a reason
export function rejectPurchaseOrder({ id, reason }: RejectPurchaseOrderPayload): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`commerce-api/le/purchase-orders/${id}/reject`, { reason }).then((r) => r.data);
}

// Moves an approved purchase order back to draft so it can be changed
export function movePurchaseOrderBackToDraft(id: string): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`commerce-api/le/purchase-orders/${id}/back-to-draft`).then((r) => r.data);
}

// Emails the purchase order with its PDF to the supplier
export function sendPurchaseOrderEmail({ id, email }: SendPurchaseOrderEmailPayload): Promise<SuccessResponse> {
  return axios
    .post<SuccessResponse>(`commerce-api/le/purchase-orders/${id}/send-email`, { email: email || null })
    .then((r) => r.data);
}

// Deletes a draft purchase order
export function deletePurchaseOrder(id: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`commerce-api/le/purchase-orders/${id}`).then((r) => r.data);
}

// Fetches a purchase order's freight, insurance and customs with what each line takes, and what was received and
// invoiced of them
export function getPurchaseOrderDeliveryCosts(id: string): Promise<PurchaseOrderDeliveryCosts> {
  return axios
    .get<PurchaseOrderDeliveryCosts>(`commerce-api/le/purchase-orders/${id}/delivery-costs`)
    .then((r) => r.data);
}

// Adds a delivery cost to a purchase order
export function addPurchaseOrderDeliveryCost({ id, data }: AddPurchaseOrderDeliveryCostVars): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`commerce-api/le/purchase-orders/${id}/delivery-costs`, data).then((r) => r.data);
}

// Changes a delivery cost of a purchase order
export function updatePurchaseOrderDeliveryCost({
  id,
  costId,
  data,
}: UpdatePurchaseOrderDeliveryCostVars): Promise<SuccessResponse> {
  return axios
    .patch<SuccessResponse>(`commerce-api/le/purchase-orders/${id}/delivery-costs/${costId}`, data)
    .then((r) => r.data);
}

// Works a purchase order's delivery costs out again, with the weights, volumes and conversions its items have now
export function workOutDeliveryCostsAgain(id: string): Promise<SuccessResponse> {
  return axios
    .post<SuccessResponse>(`commerce-api/le/purchase-orders/${id}/delivery-costs/work-out-again`)
    .then((r) => r.data);
}

// Names who is paid what a goods receipt took of a delivery cost
export function setDeliveryCostReceiptPayee({
  id,
  receiptId,
  payeeSupplierId,
}: SetDeliveryCostReceiptPayeeVars): Promise<SuccessResponse> {
  return axios
    .patch<SuccessResponse>(`commerce-api/le/purchase-orders/${id}/delivery-cost-receipts/${receiptId}/payee`, {
      payeeSupplierId,
    })
    .then((r) => r.data);
}

// Removes a delivery cost from a purchase order
export function removePurchaseOrderDeliveryCost({
  id,
  costId,
}: PurchaseOrderDeliveryCostRef): Promise<SuccessResponse> {
  return axios
    .delete<SuccessResponse>(`commerce-api/le/purchase-orders/${id}/delivery-costs/${costId}`)
    .then((r) => r.data);
}
