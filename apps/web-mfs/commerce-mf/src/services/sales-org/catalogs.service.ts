import axios from '@vritti/quantum-ui/axios';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type {
  CatalogCreated,
  CatalogData,
  CatalogListingsTableResponse,
  CatalogPriceRecordPayload,
  CatalogPriceRecordsTableResponse,
  CatalogPriceRecordUpdatePayload,
  CatalogsTableResponse,
  CreateCatalogFormData,
  PriceListMemberPayload,
  PriceListMembersTableResponse,
  UpdateCatalogFormData,
} from '@/schemas/catalogs';

const BASE = 'commerce-api/so/catalogs';

// Fetches the sales organization's catalogs from the saved table state
export function getCatalogsTable(): Promise<CatalogsTableResponse> {
  return axios.get<CatalogsTableResponse>(`${BASE}/table`, { showSuccessToast: false }).then((r) => r.data);
}

export function getCatalog(id: string): Promise<CatalogData> {
  return axios.get<CatalogData>(`${BASE}/${id}`, { showSuccessToast: false }).then((r) => r.data);
}

export function createCatalog(data: CreateCatalogFormData): Promise<CatalogCreated> {
  return axios.post<CreateResponse<CatalogCreated>>(BASE, data).then((r) => r.data.data);
}

export function updateCatalog({ id, data }: { id: string; data: UpdateCatalogFormData }): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${id}`, data).then((r) => r.data);
}

// Opens or closes a catalog for selling
export function setCatalogActive({ id, isActive }: { id: string; isActive: boolean }): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${id}/active`, { isActive }).then((r) => r.data);
}

export function deleteCatalog(id: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/${id}`).then((r) => r.data);
}

// Fetches one page of a catalog's listings from the saved table state
export function getCatalogListingsTable(catalogId: string): Promise<CatalogListingsTableResponse> {
  return axios
    .get<CatalogListingsTableResponse>(`${BASE}/${catalogId}/listings/table`, { showSuccessToast: false })
    .then((r) => r.data);
}

export function addCatalogListings({
  catalogId,
  offeringVariantIds,
}: {
  catalogId: string;
  offeringVariantIds: string[];
}): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`${BASE}/${catalogId}/listings`, { offeringVariantIds }).then((r) => r.data);
}

// Lists every active variant of a category
export function addCatalogCategoryListings({
  catalogId,
  categoryId,
}: {
  catalogId: string;
  categoryId: string;
}): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`${BASE}/${catalogId}/listings/category`, { categoryId }).then((r) => r.data);
}

// Lists every active variant of the organization
export function addAllCatalogListings(catalogId: string): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`${BASE}/${catalogId}/listings/all`).then((r) => r.data);
}

export function setCatalogListingActive({ id, isActive }: { id: string; isActive: boolean }): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/listings/${id}/active`, { isActive }).then((r) => r.data);
}

// Sets the site a listing ships from, or clears it when none is given
export function setCatalogListingDeliveringSite({
  id,
  deliveringSiteId,
}: {
  id: string;
  deliveringSiteId: string | undefined;
}): Promise<SuccessResponse> {
  return axios
    .patch<SuccessResponse>(`${BASE}/listings/${id}/delivering-site`, deliveringSiteId ? { deliveringSiteId } : {})
    .then((r) => r.data);
}

export function deleteCatalogListing(id: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/listings/${id}`).then((r) => r.data);
}

export function bulkRemoveCatalogListings({
  catalogId,
  ids,
}: {
  catalogId: string;
  ids: string[];
}): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`${BASE}/${catalogId}/listings/bulk-remove`, { ids }).then((r) => r.data);
}

// Fetches one page of a catalog's price records from the saved table state
export function getCatalogPriceRecordsTable(catalogId: string): Promise<CatalogPriceRecordsTableResponse> {
  return axios
    .get<CatalogPriceRecordsTableResponse>(`${BASE}/${catalogId}/price-records/table`, { showSuccessToast: false })
    .then((r) => r.data);
}

export function createCatalogPriceRecord({
  catalogId,
  data,
}: {
  catalogId: string;
  data: CatalogPriceRecordPayload;
}): Promise<CatalogCreated> {
  return axios
    .post<CreateResponse<CatalogCreated>>(`${BASE}/${catalogId}/price-records`, data)
    .then((r) => r.data.data);
}

export function updateCatalogPriceRecord({
  id,
  data,
}: {
  id: string;
  data: CatalogPriceRecordUpdatePayload;
}): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/price-records/${id}`, data).then((r) => r.data);
}

export function deleteCatalogPriceRecord(id: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/price-records/${id}`).then((r) => r.data);
}

// Fetches one page of a catalog's price list members from the saved table state
export function getPriceListMembersTable(catalogId: string): Promise<PriceListMembersTableResponse> {
  return axios
    .get<PriceListMembersTableResponse>(`${BASE}/${catalogId}/price-list-members/table`, { showSuccessToast: false })
    .then((r) => r.data);
}

export function addPriceListMember({
  catalogId,
  data,
}: {
  catalogId: string;
  data: PriceListMemberPayload;
}): Promise<CatalogCreated> {
  return axios
    .post<CreateResponse<CatalogCreated>>(`${BASE}/${catalogId}/price-list-members`, data)
    .then((r) => r.data.data);
}

export function removePriceListMember(id: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/price-list-members/${id}`).then((r) => r.data);
}
