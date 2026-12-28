import axios from '@vritti/quantum-ui/axios';
import type { CurrencyValue } from '@vritti/quantum-ui/currency';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { BatchSize } from '@/schemas/batch-size';
import type {
  CreatedStockAdjustmentLot,
  StockAdjustmentCounts,
  StockAdjustmentData,
  StockAdjustmentLineData,
  StockAdjustmentLineItemData,
  StockAdjustmentLineItemsTableResponse,
  StockAdjustmentLinesTableResponse,
  StockAdjustmentLotData,
  StockAdjustmentLotDetailData,
  StockAdjustmentsTableResponse,
  StockAdjustmentTreeNode,
  StockAdjustmentType,
} from '@/schemas/stock-adjustments';

export interface CreateStockAdjustmentPayload {
  inventoryItemId: string;
  type: StockAdjustmentType;
  reason: string;
  unitCost?: CurrencyValue;
}

export interface UpdateStockAdjustmentPayload {
  reason?: string;
  unitCost?: CurrencyValue;
}

export interface AddStockAdjustmentLotPayload {
  lotNumber: string;
  manufacturingDate?: string | null;
  expiryDate?: string | null;
  size?: BatchSize;
}

export interface UpdateStockAdjustmentLotPayload {
  lotNumber?: string;
  manufacturingDate?: string | null;
  expiryDate?: string | null;
  size?: BatchSize;
}

export interface AddStockAdjustmentLinePayload {
  stockAdjustmentLotId?: string | null;
  locationId?: string | null;
  quantId?: string | null;
  uomId: string;
  uomQty?: number;
  pieces?: number;
}

export interface UpdateStockAdjustmentLinePayload {
  stockAdjustmentLotId?: string | null;
  locationId?: string | null;
  quantId?: string | null;
  uomId?: string;
  uomQty?: number;
  pieces?: number;
}

export interface AddStockAdjustmentLineItemPayload {
  serialNumber: string;
}

export interface UpdateStockAdjustmentLineItemPayload {
  serialNumber: string;
}

// Reads

export function getStockAdjustmentsTable(): Promise<StockAdjustmentsTableResponse> {
  return axios.get<StockAdjustmentsTableResponse>('commerce-api/site/stock-adjustments/table').then((r) => r.data);
}

export function getStockAdjustment(id: string): Promise<StockAdjustmentData> {
  return axios.get<StockAdjustmentData>(`commerce-api/site/stock-adjustments/${id}`).then((r) => r.data);
}

// Fetches how many lines and draft lots an adjustment has, for its Breakdown tab
export function getStockAdjustmentCounts(id: string): Promise<StockAdjustmentCounts> {
  return axios.get<StockAdjustmentCounts>(`commerce-api/site/stock-adjustments/${id}/counts`).then((r) => r.data);
}

export function getStockAdjustmentLots(id: string): Promise<StockAdjustmentLotData[]> {
  return axios.get<StockAdjustmentLotData[]>(`commerce-api/site/stock-adjustments/${id}/lots`).then((r) => r.data);
}

export function getStockAdjustmentLotDetail(id: string, lotId: string): Promise<StockAdjustmentLotDetailData> {
  return axios
    .get<StockAdjustmentLotDetailData>(`commerce-api/site/stock-adjustments/${id}/lots/${lotId}/detail`)
    .then((r) => r.data);
}

export function getStockAdjustmentTree(id: string): Promise<StockAdjustmentTreeNode[]> {
  return axios.get<StockAdjustmentTreeNode[]>(`commerce-api/site/stock-adjustments/${id}/tree`).then((r) => r.data);
}

export function getStockAdjustmentLines(id: string): Promise<StockAdjustmentLineData[]> {
  return axios.get<StockAdjustmentLineData[]>(`commerce-api/site/stock-adjustments/${id}/lines`).then((r) => r.data);
}

export function getStockAdjustmentLinesTable(id: string): Promise<StockAdjustmentLinesTableResponse> {
  return axios
    .get<StockAdjustmentLinesTableResponse>(`commerce-api/site/stock-adjustments/${id}/lines/table`)
    .then((r) => r.data);
}

export function getStockAdjustmentLinesByLotTable(
  id: string,
  lotId: string,
): Promise<StockAdjustmentLinesTableResponse> {
  return axios
    .get<StockAdjustmentLinesTableResponse>(`commerce-api/site/stock-adjustments/${id}/lots/${lotId}/lines/table`)
    .then((r) => r.data);
}

export function getStockAdjustmentLine(id: string, lineId: string): Promise<StockAdjustmentLineData> {
  return axios
    .get<StockAdjustmentLineData>(`commerce-api/site/stock-adjustments/${id}/lines/${lineId}`)
    .then((r) => r.data);
}

export function getStockAdjustmentLineItemsTable(
  id: string,
  lineId: string,
): Promise<StockAdjustmentLineItemsTableResponse> {
  return axios
    .get<StockAdjustmentLineItemsTableResponse>(`commerce-api/site/stock-adjustments/${id}/lines/${lineId}/items/table`)
    .then((r) => r.data);
}

// Writes — header

export function createStockAdjustment(data: CreateStockAdjustmentPayload): Promise<StockAdjustmentData> {
  return axios
    .post<CreateResponse<StockAdjustmentData>>('commerce-api/site/stock-adjustments', data)
    .then((r) => r.data.data);
}

export function updateStockAdjustment(id: string, data: UpdateStockAdjustmentPayload): Promise<StockAdjustmentData> {
  return axios.patch<StockAdjustmentData>(`commerce-api/site/stock-adjustments/${id}`, data).then((r) => r.data);
}

export function publishStockAdjustment(id: string): Promise<StockAdjustmentData> {
  return axios.post<StockAdjustmentData>(`commerce-api/site/stock-adjustments/${id}/publish`).then((r) => r.data);
}

export function deleteStockAdjustment(id: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`commerce-api/site/stock-adjustments/${id}`).then((r) => r.data);
}

// Writes — lots

export function addStockAdjustmentLot(
  id: string,
  data: AddStockAdjustmentLotPayload,
): Promise<CreatedStockAdjustmentLot> {
  return axios
    .post<CreateResponse<CreatedStockAdjustmentLot>>(`commerce-api/site/stock-adjustments/${id}/lots`, data)
    .then((r) => r.data.data);
}

export function updateStockAdjustmentLot(
  id: string,
  lotId: string,
  data: UpdateStockAdjustmentLotPayload,
): Promise<StockAdjustmentLotData> {
  return axios
    .patch<StockAdjustmentLotData>(`commerce-api/site/stock-adjustments/${id}/lots/${lotId}`, data)
    .then((r) => r.data);
}

export function deleteStockAdjustmentLot(id: string, lotId: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`commerce-api/site/stock-adjustments/${id}/lots/${lotId}`).then((r) => r.data);
}

// Writes — lines

export function addStockAdjustmentLine(
  id: string,
  data: AddStockAdjustmentLinePayload,
): Promise<StockAdjustmentLineData> {
  return axios
    .post<CreateResponse<StockAdjustmentLineData>>(`commerce-api/site/stock-adjustments/${id}/lines`, data)
    .then((r) => r.data.data);
}

export function addOpeningLine(id: string, data: AddStockAdjustmentLinePayload): Promise<StockAdjustmentLineData> {
  return axios
    .post<CreateResponse<StockAdjustmentLineData>>(`commerce-api/site/stock-adjustments/${id}/opening-lines`, data)
    .then((r) => r.data.data);
}

export function addChangeLine(id: string, data: AddStockAdjustmentLinePayload): Promise<StockAdjustmentLineData> {
  return axios
    .post<CreateResponse<StockAdjustmentLineData>>(`commerce-api/site/stock-adjustments/${id}/change-lines`, data)
    .then((r) => r.data.data);
}

export function updateStockAdjustmentLine(
  id: string,
  lineId: string,
  data: UpdateStockAdjustmentLinePayload,
): Promise<SuccessResponse> {
  return axios
    .patch<SuccessResponse>(`commerce-api/site/stock-adjustments/${id}/lines/${lineId}`, data)
    .then((r) => r.data);
}

export function updateOpeningLine(
  id: string,
  lineId: string,
  data: UpdateStockAdjustmentLinePayload,
): Promise<SuccessResponse> {
  return axios
    .patch<SuccessResponse>(`commerce-api/site/stock-adjustments/${id}/opening-lines/${lineId}`, data)
    .then((r) => r.data);
}

export function updateChangeLine(
  id: string,
  lineId: string,
  data: UpdateStockAdjustmentLinePayload,
): Promise<SuccessResponse> {
  return axios
    .patch<SuccessResponse>(`commerce-api/site/stock-adjustments/${id}/change-lines/${lineId}`, data)
    .then((r) => r.data);
}

export function removeStockAdjustmentLine(id: string, lineId: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`commerce-api/site/stock-adjustments/${id}/lines/${lineId}`).then((r) => r.data);
}

// Writes — line items (serials)

export function addStockAdjustmentLineItem(
  id: string,
  lineId: string,
  data: AddStockAdjustmentLineItemPayload,
): Promise<CreateResponse<StockAdjustmentLineItemData>> {
  return axios
    .post<CreateResponse<StockAdjustmentLineItemData>>(
      `commerce-api/site/stock-adjustments/${id}/lines/${lineId}/items`,
      data,
    )
    .then((r) => r.data);
}

export function updateStockAdjustmentLineItem(
  id: string,
  lineId: string,
  itemId: string,
  data: UpdateStockAdjustmentLineItemPayload,
): Promise<SuccessResponse> {
  return axios
    .patch<SuccessResponse>(`commerce-api/site/stock-adjustments/${id}/lines/${lineId}/items/${itemId}`, data)
    .then((r) => r.data);
}

export function removeStockAdjustmentLineItem(id: string, lineId: string, itemId: string): Promise<SuccessResponse> {
  return axios
    .delete<SuccessResponse>(`commerce-api/site/stock-adjustments/${id}/lines/${lineId}/items/${itemId}`)
    .then((r) => r.data);
}
