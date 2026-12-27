import axios from '@vritti/quantum-ui/axios';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { InventoryItemLotsTableResponse } from '@/schemas/inventory-item-lots';
import type { InventoryItemQuantsTableResponse } from '@/schemas/inventory-item-quants';
import type {
  InventoryItemData,
  InventoryItemLedgerTableResponse,
  InventoryItemStockData,
  SiteInventoryItemCounts,
  SiteStockTableResponse,
} from '@/schemas/inventory-items';
import type { ItemValuationData, SetItemValuationFormData, SiteValuationDefault } from '@/schemas/item-valuation';
import type { SetPurchasingGroupPayload } from '@/schemas/purchasing-groups';
import type {
  AddToSitePayload,
  BlockSiteItemFormData,
  BulkAddToSitePayload,
  InventoryItemSiteData,
  ReplenishmentPayload,
  SiteItemCandidatesTableResponse,
} from '@/schemas/site-items';
import type {
  DeleteSitePurchasingDataPayload,
  InventoryItemPriceHistory,
  PriceTimelineTableResponse,
  SetSitePurchasingDataPayload,
  SupplierItemPurchasingDataTableResponse,
} from '@/schemas/suppliers';

const BASE = 'commerce-api/site/inventory-items';

export function getInventoryItemsStockTable(): Promise<SiteStockTableResponse> {
  return axios.get<SiteStockTableResponse>(`${BASE}/stock-table`).then((r) => r.data);
}

// Adds an item to the current site with how the site replenishes it and, optionally, its purchasing group
export function addToSite(
  inventoryItemId: string,
  data: AddToSitePayload,
): Promise<CreateResponse<InventoryItemSiteData>> {
  return axios
    .post<CreateResponse<InventoryItemSiteData>>(`${BASE}/${inventoryItemId}/setup`, data)
    .then((r) => r.data);
}

// Fetches one page of the organization's items the current site does not carry yet
export function getInventoryItemCandidatesTable(): Promise<SiteItemCandidatesTableResponse> {
  return axios.get<SiteItemCandidatesTableResponse>(`${BASE}/candidates/table`).then((r) => r.data);
}

// Adds items the current site does not carry yet, each with how the site replenishes it; refused whole when any is
export function bulkAddToSite(data: BulkAddToSitePayload): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`${BASE}/setup/bulk`, data).then((r) => r.data);
}

// Sets an item's price control and valuation price at the current site
export function setItemValuation(inventoryItemId: string, data: SetItemValuationFormData): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${inventoryItemId}/setup/valuation`, data).then((r) => r.data);
}

// Changes how the current site replenishes an item
export function updateReplenishment(inventoryItemId: string, data: ReplenishmentPayload): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${inventoryItemId}/setup`, data).then((r) => r.data);
}

// Stops the current site buying an item, with why
export function blockSiteItem(inventoryItemId: string, data: BlockSiteItemFormData): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`${BASE}/${inventoryItemId}/setup/block`, data).then((r) => r.data);
}

// Stops the current site buying the selected items, with one reason for all
export function bulkBlockSiteItems(inventoryItemIds: string[], data: BlockSiteItemFormData): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`${BASE}/setup/bulk/block`, { inventoryItemIds, ...data }).then((r) => r.data);
}

// Lets the current site buy an item again
export function unblockSiteItem(inventoryItemId: string): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`${BASE}/${inventoryItemId}/setup/unblock`).then((r) => r.data);
}

// Lets the current site buy the selected items again where it has blocked them
export function bulkUnblockSiteItems(inventoryItemIds: string[]): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`${BASE}/setup/bulk/unblock`, { inventoryItemIds }).then((r) => r.data);
}

// Sets one purchasing group on the selected items the current site carries
export function bulkSetSiteItemsPurchasingGroup(
  inventoryItemIds: string[],
  data: SetPurchasingGroupPayload,
): Promise<SuccessResponse> {
  return axios
    .put<SuccessResponse>(`${BASE}/setup/bulk/purchasing-group`, { inventoryItemIds, ...data })
    .then((r) => r.data);
}

// How the current site carries an item, or null while it does not
export function getSiteItem(inventoryItemId: string): Promise<InventoryItemSiteData | null> {
  return axios.get<InventoryItemSiteData | null>(`${BASE}/${inventoryItemId}/setup`).then((r) => r.data);
}

// An item's price control and valuation price at the current site
export function getItemValuation(inventoryItemId: string): Promise<ItemValuationData> {
  return axios
    .get<ItemValuationData>(`${BASE}/${inventoryItemId}/setup/valuation`, { showSuccessToast: false })
    .then((r) => r.data);
}

// Removes an item from the current site
export function removeFromSite(inventoryItemId: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/${inventoryItemId}/setup`).then((r) => r.data);
}

// The price control an item added to the current site starts with
export function getSiteValuationDefault(): Promise<SiteValuationDefault> {
  return axios
    .get<SiteValuationDefault>(`${BASE}/setup/valuation-default`, { showSuccessToast: false })
    .then((r) => r.data);
}

// Removes the selected items from the current site; refused whole while any of them is still in use here
export function bulkRemoveFromSite(inventoryItemIds: string[]): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/setup/bulk`, { data: { inventoryItemIds } }).then((r) => r.data);
}

export function getInventoryItem(id: string): Promise<InventoryItemData> {
  return axios.get<InventoryItemData>(`${BASE}/${id}`).then((r) => r.data);
}

// Fetches how many rows each tab of the item's detail page lists at the current site
export function getInventoryItemCounts(id: string): Promise<SiteInventoryItemCounts> {
  return axios.get<SiteInventoryItemCounts>(`${BASE}/${id}/counts`).then((r) => r.data);
}

export function getInventoryItemQuantsTable(id: string): Promise<InventoryItemQuantsTableResponse> {
  return axios.get<InventoryItemQuantsTableResponse>(`${BASE}/${id}/quants/table`).then((r) => r.data);
}

export function getInventoryItemLotsTable(id: string): Promise<InventoryItemLotsTableResponse> {
  return axios.get<InventoryItemLotsTableResponse>(`${BASE}/${id}/lots/table`).then((r) => r.data);
}

export function getInventoryItemStocks(id: string): Promise<InventoryItemStockData[]> {
  return axios.get<InventoryItemStockData[]>(`${BASE}/${id}/stocks`).then((r) => r.data);
}

// Sets the site's own lead time and minimum order for one of the item's supplier items in a purchasing org serving it
export function setPurchasingData(
  id: string,
  supplierItemId: string,
  data: SetSitePurchasingDataPayload,
): Promise<SuccessResponse> {
  return axios.put<SuccessResponse>(`${BASE}/${id}/purchasing-data/${supplierItemId}`, data).then((r) => r.data);
}

// Fetches the item's supplier items with their price, lead time and minimum order at the site in the table's purchasing
// org
export function getPurchasingDataTable(id: string): Promise<SupplierItemPurchasingDataTableResponse> {
  return axios
    .get<SupplierItemPurchasingDataTableResponse>(`${BASE}/${id}/purchasing-data/table`, { showSuccessToast: false })
    .then((r) => r.data);
}

// Removes the site's own lead time and minimum order for one of the item's supplier items in a purchasing org
export function deletePurchasingData(
  id: string,
  supplierItemId: string,
  data: DeleteSitePurchasingDataPayload,
): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/${id}/purchasing-data/${supplierItemId}`, { data }).then((r) => r.data);
}

export function getInventoryItemLedgerTable(id: string): Promise<InventoryItemLedgerTableResponse> {
  return axios.get<InventoryItemLedgerTableResponse>(`${BASE}/${id}/ledger/table`).then((r) => r.data);
}

export function getInventoryItemPricesTable(id: string): Promise<PriceTimelineTableResponse> {
  return axios.get<PriceTimelineTableResponse>(`${BASE}/${id}/prices/table`).then((r) => r.data);
}

export function getInventoryItemPriceHistory(id: string): Promise<InventoryItemPriceHistory> {
  return axios.get<InventoryItemPriceHistory>(`${BASE}/${id}/prices/history`).then((r) => r.data);
}
