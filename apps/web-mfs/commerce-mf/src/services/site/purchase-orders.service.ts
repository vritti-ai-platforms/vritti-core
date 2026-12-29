import axios from '@vritti/quantum-ui/axios';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { PurchaseOrderDeliveryCosts } from '@/schemas/delivery-costs';
import type { GoodsReceiptsTableResponse } from '@/schemas/goods-receipts';
import type { InboundDeliveriesTableResponse } from '@/schemas/inbound-deliveries';
import type {
  PurchaseOrderCounts,
  PurchaseOrderDetail,
  PurchaseOrderItemRef,
  PurchaseOrderItemsTableResponse,
  PurchaseOrderProblemsResponse,
  PurchaseOrderScheduleLine,
  PurchaseOrderSupplyCost,
  PurchaseOrdersTableResponse,
} from '@/schemas/purchase-orders';

// Fetches the site's purchase orders for the data table
export function getPurchaseOrdersTable(): Promise<PurchaseOrdersTableResponse> {
  return axios.get<PurchaseOrdersTableResponse>('commerce-api/site/purchase-orders/table').then((r) => r.data);
}

// Fetches one purchase order
export function getPurchaseOrder(id: string): Promise<PurchaseOrderDetail> {
  return axios.get<PurchaseOrderDetail>(`commerce-api/site/purchase-orders/${id}`).then((r) => r.data);
}

// Fetches how many lines a purchase order has and how many deliveries, receipts and invoices are on them, one per tab
export function getPurchaseOrderCounts(id: string): Promise<PurchaseOrderCounts> {
  return axios.get<PurchaseOrderCounts>(`commerce-api/site/purchase-orders/${id}/counts`).then((r) => r.data);
}

// Fetches the inventory items ordered on a purchase order
export function getPurchaseOrderItemIds(id: string): Promise<string[]> {
  return axios.get<string[]>(`commerce-api/site/purchase-orders/${id}/items/ids`).then((r) => r.data);
}

// Fetches a purchase order's lines for the data table
export function getPurchaseOrderItemsTable(id: string): Promise<PurchaseOrderItemsTableResponse> {
  return axios
    .get<PurchaseOrderItemsTableResponse>(`commerce-api/site/purchase-orders/${id}/items/table`)
    .then((r) => r.data);
}

// Fetches the inbound deliveries carrying a line of a purchase order for the data table
export function getPurchaseOrderInboundDeliveriesTable(id: string): Promise<InboundDeliveriesTableResponse> {
  return axios
    .get<InboundDeliveriesTableResponse>(`commerce-api/site/purchase-orders/${id}/inbound-deliveries/table`)
    .then((r) => r.data);
}

// Fetches the goods receipts counted against a purchase order for the data table
export function getPurchaseOrderGoodsReceiptsTable(id: string): Promise<GoodsReceiptsTableResponse> {
  return axios
    .get<GoodsReceiptsTableResponse>(`commerce-api/site/purchase-orders/${id}/goods-receipts/table`)
    .then((r) => r.data);
}

// Fetches what the system has flagged on a purchase order's receipts and invoices, by line and for the whole order
export function getPurchaseOrderProblems(id: string): Promise<PurchaseOrderProblemsResponse> {
  return axios
    .get<PurchaseOrderProblemsResponse>(`commerce-api/site/purchase-orders/${id}/problems`)
    .then((r) => r.data);
}

// Fetches what a purchase order's goods cost the site of ours that supplies them when no invoice follows
export function getPurchaseOrderSupplyCost(id: string): Promise<PurchaseOrderSupplyCost> {
  return axios.get<PurchaseOrderSupplyCost>(`commerce-api/site/purchase-orders/${id}/supply-cost`).then((r) => r.data);
}

// Downloads the purchase order as a PDF
export function downloadPurchaseOrderPdf(id: string): Promise<Blob> {
  return axios.get<Blob>(`commerce-api/site/purchase-orders/${id}/pdf`, { responseType: 'blob' }).then((r) => r.data);
}

// Fetches the schedule lines of a purchase order line with their purchases and fill
export function getPurchaseOrderScheduleLines({
  id,
  itemId,
}: PurchaseOrderItemRef): Promise<PurchaseOrderScheduleLine[]> {
  return axios
    .get<PurchaseOrderScheduleLine[]>(`commerce-api/site/purchase-orders/${id}/items/${itemId}/schedule-lines`)
    .then((r) => r.data);
}

// Closes a purchase order short — no further receipts expected
export function completePurchaseOrderDelivery(id: string): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`commerce-api/site/purchase-orders/${id}/complete-delivery`).then((r) => r.data);
}

// Fetches a purchase order's freight, insurance and customs with what each line takes, and what was received and
// invoiced of them
export function getPurchaseOrderDeliveryCosts(id: string): Promise<PurchaseOrderDeliveryCosts> {
  return axios
    .get<PurchaseOrderDeliveryCosts>(`commerce-api/site/purchase-orders/${id}/delivery-costs`)
    .then((r) => r.data);
}
