import axios from '@vritti/quantum-ui/axios';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { QuotationsTableResponse } from '@/schemas/quotations';
import type {
  CreatedSupplierPoEnrollment,
  CreateSupplierPoEnrollmentPayload,
  SetSupplierPoEnrollmentActiveVars,
  SetSupplierPoEnrollmentBlockedVars,
  SupplierPoEnrollment,
  SupplierPoEnrollmentsTableResponse,
  UpdateSupplierPoEnrollmentVars,
} from '@/schemas/supplier-po-enrollments';
import type {
  AddSupplierItemPricePayload,
  AddSupplierSiteItemPayload,
  BulkSetSupplierSiteItemPreferredPayload,
  SetSupplierItemPurchasingDataPayload,
  SupplierItemPriceHistory,
  SupplierItemPriceRow,
  SupplierItemPricesTableResponse,
  SupplierItemPurchasingData,
  SupplierSiteItemRow,
  SupplierSiteItemsTableResponse,
  UpdateSupplierItemPricePayload,
  UpdateSupplierSiteItemPayload,
} from '@/schemas/suppliers';

const BASE = 'commerce-api/po/suppliers';

// Fetches the suppliers enrolled in the session purchasing organization for the data table
export function getSupplierPoEnrollmentsTable(): Promise<SupplierPoEnrollmentsTableResponse> {
  return axios.get<SupplierPoEnrollmentsTableResponse>(`${BASE}/table`).then((r) => r.data);
}

// Fetches a supplier's buying terms in the session purchasing organization
export function getSupplierPoEnrollment(supplierId: string): Promise<SupplierPoEnrollment> {
  return axios.get<SupplierPoEnrollment>(`${BASE}/${supplierId}`).then((r) => r.data);
}

// Enrolls a supplier of the organization to the session purchasing organization with its buying terms
export function createSupplierPoEnrollment({
  supplierId,
  ...data
}: CreateSupplierPoEnrollmentPayload): Promise<CreateResponse<CreatedSupplierPoEnrollment>> {
  return axios.post<CreateResponse<CreatedSupplierPoEnrollment>>(`${BASE}/${supplierId}`, data).then((r) => r.data);
}

// Replaces a supplier's buying terms
export function updateSupplierPoEnrollment({
  supplierId,
  data,
}: UpdateSupplierPoEnrollmentVars): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${supplierId}`, data).then((r) => r.data);
}

// Activates or deactivates a supplier in the session purchasing organization
export function setSupplierPoEnrollmentActive({
  supplierId,
  isActive,
}: SetSupplierPoEnrollmentActiveVars): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${supplierId}/active`, { isActive }).then((r) => r.data);
}

// Blocks or unblocks buying from a supplier in the session purchasing organization
export function setSupplierPoEnrollmentBlocked({
  supplierId,
  purchasingBlocked,
}: SetSupplierPoEnrollmentBlockedVars): Promise<SuccessResponse> {
  return axios
    .patch<SuccessResponse>(`${BASE}/${supplierId}/purchasing-block`, { purchasingBlocked })
    .then((r) => r.data);
}

// Removes a supplier from the session purchasing organization
export function deleteSupplierPoEnrollment(supplierId: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/${supplierId}`).then((r) => r.data);
}

// Fetches a supplier item's price timeline in the purchasing organization, or at the site in the table's context
export function getSupplierItemPricesTable(
  supplierId: string,
  itemId: string,
): Promise<SupplierItemPricesTableResponse> {
  return axios
    .get<SupplierItemPricesTableResponse>(`${BASE}/${supplierId}/items/${itemId}/prices/table`)
    .then((r) => r.data);
}

// Fetches a supplier item's price windows in one currency, grouped by site, at the history's saved context
export function getSupplierItemPriceHistory(supplierId: string, itemId: string): Promise<SupplierItemPriceHistory> {
  return axios.get<SupplierItemPriceHistory>(`${BASE}/${supplierId}/items/${itemId}/price-history`).then((r) => r.data);
}

// Adds a validity-dated price of the purchasing organization, or an override at each given site of it
export function addSupplierItemPrice({
  supplierId,
  itemId,
  data,
}: {
  supplierId: string;
  itemId: string;
  data: AddSupplierItemPricePayload;
}): Promise<CreateResponse<SupplierItemPriceRow[]>> {
  return axios
    .post<CreateResponse<SupplierItemPriceRow[]>>(`${BASE}/${supplierId}/items/${itemId}/prices`, data)
    .then((r) => r.data);
}

// Updates a price's amount, scheme or end date
export function updateSupplierItemPrice({
  supplierId,
  itemId,
  priceId,
  data,
}: {
  supplierId: string;
  itemId: string;
  priceId: string;
  data: UpdateSupplierItemPricePayload;
}): Promise<SuccessResponse> {
  return axios
    .patch<SuccessResponse>(`${BASE}/${supplierId}/items/${itemId}/prices/${priceId}`, data)
    .then((r) => r.data);
}

// Deletes a price not yet in force
export function deleteSupplierItemPrice({
  supplierId,
  itemId,
  priceId,
}: {
  supplierId: string;
  itemId: string;
  priceId: string;
}): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/${supplierId}/items/${itemId}/prices/${priceId}`).then((r) => r.data);
}

// A supplier item's own lead time and minimum order in the purchasing organization beside the organization defaults
export function getSupplierItemPurchasingData(supplierId: string, itemId: string): Promise<SupplierItemPurchasingData> {
  return axios
    .get<SupplierItemPurchasingData>(`${BASE}/${supplierId}/items/${itemId}/purchasing-data`)
    .then((r) => r.data);
}

// Sets a supplier item's own lead time and minimum order in the purchasing organization; null follows the default
export function setSupplierItemPurchasingData({
  supplierId,
  itemId,
  data,
}: {
  supplierId: string;
  itemId: string;
  data: SetSupplierItemPurchasingDataPayload;
}): Promise<SuccessResponse> {
  return axios
    .patch<SuccessResponse>(`${BASE}/${supplierId}/items/${itemId}/purchasing-data`, data)
    .then((r) => r.data);
}

// Fetches the sites of the purchasing organization a supplier item is set up at
export function getSupplierSiteItemsTable(supplierId: string, itemId: string): Promise<SupplierSiteItemsTableResponse> {
  return axios
    .get<SupplierSiteItemsTableResponse>(`${BASE}/${supplierId}/items/${itemId}/site-items/table`)
    .then((r) => r.data);
}

// Sets a supplier item up at a site of the purchasing organization
export function addSupplierSiteItem({
  supplierId,
  itemId,
  data,
}: {
  supplierId: string;
  itemId: string;
  data: AddSupplierSiteItemPayload;
}): Promise<CreateResponse<SupplierSiteItemRow>> {
  return axios
    .post<CreateResponse<SupplierSiteItemRow>>(`${BASE}/${supplierId}/items/${itemId}/site-items`, data)
    .then((r) => r.data);
}

// Updates a supplier item's preference and lead time at one site
export function updateSupplierSiteItem({
  supplierId,
  itemId,
  supplierSiteItemId,
  data,
}: {
  supplierId: string;
  itemId: string;
  supplierSiteItemId: string;
  data: UpdateSupplierSiteItemPayload;
}): Promise<SuccessResponse> {
  return axios
    .patch<SuccessResponse>(`${BASE}/${supplierId}/items/${itemId}/site-items/${supplierSiteItemId}`, data)
    .then((r) => r.data);
}

// Marks supplier items preferred (or not) at the chosen sites in a single request
export function bulkSetSupplierSiteItemPreferred({
  supplierId,
  data,
}: {
  supplierId: string;
  data: BulkSetSupplierSiteItemPreferredPayload;
}): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${supplierId}/site-items/preferred`, data).then((r) => r.data);
}

// Removes a supplier item from a site
export function deleteSupplierSiteItem({
  supplierId,
  itemId,
  supplierSiteItemId,
}: {
  supplierId: string;
  itemId: string;
  supplierSiteItemId: string;
}): Promise<SuccessResponse> {
  return axios
    .delete<SuccessResponse>(`${BASE}/${supplierId}/items/${itemId}/site-items/${supplierSiteItemId}`)
    .then((r) => r.data);
}

// Fetches one page of a supplier's quotations to the purchasing organization
export function getSupplierQuotationsTable(supplierId: string): Promise<QuotationsTableResponse> {
  return axios.get<QuotationsTableResponse>(`${BASE}/${supplierId}/quotations/table`).then((r) => r.data);
}
