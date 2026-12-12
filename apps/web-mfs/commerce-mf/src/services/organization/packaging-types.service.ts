import axios from '@vritti/quantum-ui/axios';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type {
  AddPackagingTypeItemFormData,
  CreatedPackagingType,
  CreatedPackagingTypeItem,
  CreatePackagingTypePayload,
  PackagingTypeCardOption,
  PackagingTypeData,
  PackagingTypesTableResponse,
  UpdatePackagingTypeItemFormData,
  UpdatePackagingTypeVars,
} from '@/schemas/packaging-types';

const BASE = 'commerce-api/org/packaging-types';

// Fetches the active packaging types with their size and packaging materials, for pickers drawn as cards
export function getPackagingTypeCardOptions(): Promise<PackagingTypeCardOption[]> {
  return axios
    .get<{ options: PackagingTypeCardOption[] }>('commerce-api/select-api/packaging-types', {
      params: { valueKey: 'id', labelKey: 'name', additionalKeys: 'length,width,height,materials', limit: 100 },
    })
    .then((r) => r.data.options);
}

// Fetches the current page of packaging types from the saved table state
export function getPackagingTypesTable(): Promise<PackagingTypesTableResponse> {
  return axios.get<PackagingTypesTableResponse>(`${BASE}/table`).then((r) => r.data);
}

// Fetches a packaging type with the items one package of it uses
export function getPackagingType(id: string): Promise<PackagingTypeData> {
  return axios.get<PackagingTypeData>(`${BASE}/${id}`).then((r) => r.data);
}

// Creates a packaging type; its size is in cm
export function createPackagingType(data: CreatePackagingTypePayload): Promise<CreateResponse<CreatedPackagingType>> {
  return axios.post<CreateResponse<CreatedPackagingType>>(BASE, data).then((r) => r.data);
}

// Updates a packaging type by ID
export function updatePackagingType({ id, data }: UpdatePackagingTypeVars): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${id}`, data).then((r) => r.data);
}

// Deletes a packaging type along with its item list
export function deletePackagingType(id: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/${id}`).then((r) => r.data);
}

// Adds a packaging item to a packaging type, with the quantity one package uses
export function addPackagingTypeItem(
  packagingTypeId: string,
  data: AddPackagingTypeItemFormData,
): Promise<CreateResponse<CreatedPackagingTypeItem>> {
  return axios
    .post<CreateResponse<CreatedPackagingTypeItem>>(`${BASE}/${packagingTypeId}/items`, data)
    .then((r) => r.data);
}

// Changes the quantity of an item one package of the type uses
export function updatePackagingTypeItem(
  packagingTypeId: string,
  itemId: string,
  data: UpdatePackagingTypeItemFormData,
): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${packagingTypeId}/items/${itemId}`, data).then((r) => r.data);
}

// Removes an item from a packaging type
export function removePackagingTypeItem(packagingTypeId: string, itemId: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/${packagingTypeId}/items/${itemId}`).then((r) => r.data);
}
