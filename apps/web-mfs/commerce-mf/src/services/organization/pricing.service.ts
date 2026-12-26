import axios from '@vritti/quantum-ui/axios';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type {
  CreatePriceElementFormData,
  CreatePriceExclusionGroupFormData,
  CreatePriceListFormData,
  CreatePriceSearchSequenceFormData,
  CreatePricingSchemePayload,
  PriceElementsTableResponse,
  PriceExclusionGroupsTableResponse,
  PriceListsTableResponse,
  PriceSearchSequencesTableResponse,
  PricingCreated,
  PricingSchemesTableResponse,
  UpdatePriceElementFormData,
  UpdatePriceExclusionGroupFormData,
  UpdatePriceListFormData,
  UpdatePriceSearchSequenceFormData,
  UpdatePricingSchemePayload,
} from '@/schemas/pricing';

const BASE = 'commerce-api/org/pricing';

// Fetches the current page of price lists from the saved table state
export function getPriceListsTable(): Promise<PriceListsTableResponse> {
  return axios
    .get<PriceListsTableResponse>(`${BASE}/price-lists/table`, { showSuccessToast: false })
    .then((r) => r.data);
}

export function createPriceList(data: CreatePriceListFormData): Promise<PricingCreated> {
  return axios.post<CreateResponse<PricingCreated>>(`${BASE}/price-lists`, data).then((r) => r.data.data);
}

export function updatePriceList({ id, data }: { id: string; data: UpdatePriceListFormData }): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/price-lists/${id}`, data).then((r) => r.data);
}

// Activates or deactivates a price list
export function setPriceListActive({ id, isActive }: { id: string; isActive: boolean }): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/price-lists/${id}/active`, { isActive }).then((r) => r.data);
}

export function deletePriceList(id: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/price-lists/${id}`).then((r) => r.data);
}

// Fetches the current page of exclusion groups from the saved table state
export function getPriceExclusionGroupsTable(): Promise<PriceExclusionGroupsTableResponse> {
  return axios
    .get<PriceExclusionGroupsTableResponse>(`${BASE}/exclusion-groups/table`, { showSuccessToast: false })
    .then((r) => r.data);
}

export function createPriceExclusionGroup(data: CreatePriceExclusionGroupFormData): Promise<PricingCreated> {
  return axios.post<CreateResponse<PricingCreated>>(`${BASE}/exclusion-groups`, data).then((r) => r.data.data);
}

export function updatePriceExclusionGroup({
  id,
  data,
}: {
  id: string;
  data: UpdatePriceExclusionGroupFormData;
}): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/exclusion-groups/${id}`, data).then((r) => r.data);
}

export function deletePriceExclusionGroup(id: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/exclusion-groups/${id}`).then((r) => r.data);
}

// Fetches the current page of search sequences from the saved table state
export function getPriceSearchSequencesTable(): Promise<PriceSearchSequencesTableResponse> {
  return axios
    .get<PriceSearchSequencesTableResponse>(`${BASE}/search-sequences/table`, { showSuccessToast: false })
    .then((r) => r.data);
}

export function createPriceSearchSequence(data: CreatePriceSearchSequenceFormData): Promise<PricingCreated> {
  return axios.post<CreateResponse<PricingCreated>>(`${BASE}/search-sequences`, data).then((r) => r.data.data);
}

export function updatePriceSearchSequence({
  id,
  data,
}: {
  id: string;
  data: UpdatePriceSearchSequenceFormData;
}): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/search-sequences/${id}`, data).then((r) => r.data);
}

export function deletePriceSearchSequence(id: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/search-sequences/${id}`).then((r) => r.data);
}

// Fetches the current page of price elements from the saved table state
export function getPriceElementsTable(): Promise<PriceElementsTableResponse> {
  return axios
    .get<PriceElementsTableResponse>(`${BASE}/elements/table`, { showSuccessToast: false })
    .then((r) => r.data);
}

export function createPriceElement(data: CreatePriceElementFormData): Promise<PricingCreated> {
  return axios.post<CreateResponse<PricingCreated>>(`${BASE}/elements`, data).then((r) => r.data.data);
}

export function updatePriceElement({
  id,
  data,
}: {
  id: string;
  data: UpdatePriceElementFormData;
}): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/elements/${id}`, data).then((r) => r.data);
}

// Activates or deactivates a price element
export function setPriceElementActive({ id, isActive }: { id: string; isActive: boolean }): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/elements/${id}/active`, { isActive }).then((r) => r.data);
}

export function deletePriceElement(id: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/elements/${id}`).then((r) => r.data);
}

// Fetches the current page of pricing schemes from the saved table state
export function getPricingSchemesTable(): Promise<PricingSchemesTableResponse> {
  return axios
    .get<PricingSchemesTableResponse>(`${BASE}/schemes/table`, { showSuccessToast: false })
    .then((r) => r.data);
}

export function createPricingScheme(data: CreatePricingSchemePayload): Promise<PricingCreated> {
  return axios.post<CreateResponse<PricingCreated>>(`${BASE}/schemes`, data).then((r) => r.data.data);
}

export function updatePricingScheme({
  id,
  data,
}: {
  id: string;
  data: UpdatePricingSchemePayload;
}): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/schemes/${id}`, data).then((r) => r.data);
}

// Activates or deactivates a pricing scheme
export function setPricingSchemeActive({ id, isActive }: { id: string; isActive: boolean }): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/schemes/${id}/active`, { isActive }).then((r) => r.data);
}

export function deletePricingScheme(id: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/schemes/${id}`).then((r) => r.data);
}
