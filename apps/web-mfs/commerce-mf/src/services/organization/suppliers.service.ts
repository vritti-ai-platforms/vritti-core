import axios from '@vritti/quantum-ui/axios';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { CompanyContactRow } from '@/schemas/companies';
import type {
  CreatedSupplierLegalEntity,
  CreateOrgSupplierLegalEntityVars,
  OrgSupplierLegalEntitiesTableResponse,
} from '@/schemas/supplier-legal-entities';
import type {
  CreatedSupplierPurchasingOrg,
  CreateOrgSupplierPurchasingOrgVars,
  SupplierPurchasingOrgsTableResponse,
} from '@/schemas/supplier-purchasing-orgs';
import type {
  AddSupplierItemPayload,
  AddSupplierOrderContactVars,
  BulkSetSupplierActiveVars,
  BulkSetSupplierItemDefaultLeadTimePayload,
  BulkSetSupplierItemMinOrderPayload,
  CreatedSupplier,
  CreateSupplierPayload,
  SetSupplierActiveVars,
  SetSupplierPostingBlockedVars,
  SetSupplierPurchasingBlockedVars,
  SupplierCounts,
  SupplierDetail,
  SupplierItemCounts,
  SupplierItemData,
  SupplierItemDetail,
  SupplierItemsTableResponse,
  SuppliersTableResponse,
  UpdateSupplierItemPayload,
  UpdateSupplierVars,
} from '@/schemas/suppliers';

const BASE = 'commerce-api/org/suppliers';

// Fetches the organization's suppliers for the data table
export function getSuppliersTable(): Promise<SuppliersTableResponse> {
  return axios.get<SuppliersTableResponse>(`${BASE}/table`).then((r) => r.data);
}

// Fetches a supplier with its party, whether it holds a sales-tax registration, and its extension counts
export function getSupplier(id: string): Promise<SupplierDetail> {
  return axios.get<SupplierDetail>(`${BASE}/${id}`).then((r) => r.data);
}

// Fetches the supplier company's contacts who take its orders, the primary one first
export function getSupplierOrderContacts(supplierId: string): Promise<CompanyContactRow[]> {
  return axios.get<CompanyContactRow[]>(`${BASE}/${supplierId}/order-contacts`).then((r) => r.data);
}

// Fetches how many items, people, purchasing orgs and legal entities a supplier has, one per tab
export function getSupplierCounts(id: string): Promise<SupplierCounts> {
  return axios.get<SupplierCounts>(`${BASE}/${id}/counts`).then((r) => r.data);
}

// Creates a supplier of the organization
export function createSupplier(data: CreateSupplierPayload): Promise<CreateResponse<CreatedSupplier>> {
  return axios.post<CreateResponse<CreatedSupplier>>(BASE, data).then((r) => r.data);
}

// Gives one of the supplier company's contacts the Ordering function
export function addSupplierOrderContact({
  supplierId,
  relationshipId,
}: AddSupplierOrderContactVars): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`${BASE}/${supplierId}/order-contacts`, { relationshipId }).then((r) => r.data);
}

// Extends a supplier to a purchasing organization of the org with its buying terms there
export function createSupplierPurchasingOrg({
  supplierId,
  data,
}: CreateOrgSupplierPurchasingOrgVars): Promise<CreateResponse<CreatedSupplierPurchasingOrg>> {
  return axios
    .post<CreateResponse<CreatedSupplierPurchasingOrg>>(`${BASE}/${supplierId}/purchasing-orgs`, data)
    .then((r) => r.data);
}

// Extends a supplier to a legal entity of the org with its invoice and payment data there
export function createSupplierLegalEntity({
  supplierId,
  data,
}: CreateOrgSupplierLegalEntityVars): Promise<CreateResponse<CreatedSupplierLegalEntity>> {
  return axios
    .post<CreateResponse<CreatedSupplierLegalEntity>>(`${BASE}/${supplierId}/legal-entities`, data)
    .then((r) => r.data);
}

// Updates a supplier's code and notes
export function updateSupplier({ id, data }: UpdateSupplierVars): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${id}`, data).then((r) => r.data);
}

// Activates or deactivates a supplier
export function setSupplierActive({ id, isActive }: SetSupplierActiveVars): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${id}/active`, { isActive }).then((r) => r.data);
}

// Activates or deactivates several suppliers in a single request
export function bulkSetSupplierActive(data: BulkSetSupplierActiveVars): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/bulk-active`, data).then((r) => r.data);
}

// Blocks or unblocks buying from a supplier in every purchasing organization
export function setSupplierPurchasingBlocked({
  id,
  purchasingBlocked,
}: SetSupplierPurchasingBlockedVars): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${id}/purchasing-block`, { purchasingBlocked }).then((r) => r.data);
}

// Blocks or unblocks posting a supplier's invoices and payments in every legal entity
export function setSupplierPostingBlocked({
  id,
  postingBlocked,
}: SetSupplierPostingBlockedVars): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${id}/posting-block`, { postingBlocked }).then((r) => r.data);
}

// Deletes a supplier nothing references
export function deleteSupplier(id: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/${id}`).then((r) => r.data);
}

// Fetches a supplier's items for the data table
export function getSupplierItemsTable(supplierId: string): Promise<SupplierItemsTableResponse> {
  return axios.get<SupplierItemsTableResponse>(`${BASE}/${supplierId}/items/table`).then((r) => r.data);
}

// Fetches the legal entities a supplier is extended to, with its invoice and payment data in each
export function getSupplierLegalEntitiesTable(supplierId: string): Promise<OrgSupplierLegalEntitiesTableResponse> {
  return axios
    .get<OrgSupplierLegalEntitiesTableResponse>(`${BASE}/${supplierId}/legal-entities/table`)
    .then((r) => r.data);
}

// Fetches the purchasing orgs a supplier is extended to, with its buying terms in each
export function getSupplierPurchasingOrgsTable(supplierId: string): Promise<SupplierPurchasingOrgsTableResponse> {
  return axios
    .get<SupplierPurchasingOrgsTableResponse>(`${BASE}/${supplierId}/purchasing-orgs/table`)
    .then((r) => r.data);
}

// Adds an item the supplier sells
export function addSupplierItem({
  supplierId,
  data,
}: {
  supplierId: string;
  data: AddSupplierItemPayload;
}): Promise<CreateResponse<SupplierItemData>> {
  return axios.post<CreateResponse<SupplierItemData>>(`${BASE}/${supplierId}/items`, data).then((r) => r.data);
}

// Updates a supplier item's code, unit, minimum order and lead time
export function updateSupplierItem({
  supplierId,
  itemId,
  data,
}: {
  supplierId: string;
  itemId: string;
  data: UpdateSupplierItemPayload;
}): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${supplierId}/items/${itemId}`, data).then((r) => r.data);
}

// Sets (or clears) the minimum order of several supplier items in a single request
export function bulkSetSupplierItemMinOrder({
  supplierId,
  data,
}: {
  supplierId: string;
  data: BulkSetSupplierItemMinOrderPayload;
}): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${supplierId}/items/bulk-min-order`, data).then((r) => r.data);
}

// Sets the default lead time of several supplier items in a single request; their sites that follow it take it too
export function bulkSetSupplierItemDefaultLeadTime({
  supplierId,
  data,
}: {
  supplierId: string;
  data: BulkSetSupplierItemDefaultLeadTimePayload;
}): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${supplierId}/items/bulk-default-lead-time`, data).then((r) => r.data);
}

// Removes an item from a supplier
export function unlinkSupplierItem({
  supplierId,
  itemId,
}: {
  supplierId: string;
  itemId: string;
}): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/${supplierId}/items/${itemId}`).then((r) => r.data);
}

// Fetches one of a supplier's items for its page
export function getSupplierItem(supplierId: string, itemId: string): Promise<SupplierItemDetail> {
  return axios.get<SupplierItemDetail>(`${BASE}/${supplierId}/items/${itemId}`).then((r) => r.data);
}

// Fetches how many sites and prices a supplier item has, one per tab
export function getSupplierItemCounts(supplierId: string, itemId: string): Promise<SupplierItemCounts> {
  return axios.get<SupplierItemCounts>(`${BASE}/${supplierId}/items/${itemId}/counts`).then((r) => r.data);
}
