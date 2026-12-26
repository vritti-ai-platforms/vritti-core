import axios from '@vritti/quantum-ui/axios';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type {
  CreatedProperty,
  CreatePropertyPayload,
  PropertiesTableResponse,
  PropertyData,
  SetPropertyActiveData,
  SetPropertyAllowedNumbersData,
  UpdatePropertyData,
  UpsertPropertyValuesData,
} from '@/schemas/properties';

const BASE = 'commerce-api/org/properties';

// Fetches the current page of properties from the saved table state
export function getPropertiesTable(): Promise<PropertiesTableResponse> {
  return axios.get<PropertiesTableResponse>(`${BASE}/table`).then((r) => r.data);
}

// Fetches a property with its values
export function getProperty(id: string): Promise<PropertyData> {
  return axios.get<PropertyData>(`${BASE}/${id}`).then((r) => r.data);
}

// Creates a property of the organization
export function createProperty(data: CreatePropertyPayload): Promise<CreateResponse<CreatedProperty>> {
  return axios.post<CreateResponse<CreatedProperty>>(BASE, data).then((r) => r.data);
}

// Updates a property by ID; its code, type and unit group stay fixed
export function updateProperty({ id, data }: UpdatePropertyData): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${id}`, data).then((r) => r.data);
}

// Replaces a value list property's values
export function upsertPropertyValues({ propertyId, values }: UpsertPropertyValuesData): Promise<SuccessResponse> {
  return axios.put<SuccessResponse>(`${BASE}/${propertyId}/values`, { values }).then((r) => r.data);
}

// Replaces the numbers a number property offers to pick from
export function setPropertyAllowedNumbers({
  propertyId,
  ...body
}: SetPropertyAllowedNumbersData): Promise<SuccessResponse> {
  return axios.put<SuccessResponse>(`${BASE}/${propertyId}/allowed-numbers`, body).then((r) => r.data);
}

// Switches a property on or off
export function setPropertyActive({ id, isActive }: SetPropertyActiveData): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${id}/active`, { isActive }).then((r) => r.data);
}

// Deletes a property nothing uses
export function deleteProperty(id: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/${id}`).then((r) => r.data);
}
