import axios from '@vritti/quantum-ui/axios';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { CreateUomData, CreateUomResponse, UomTableResponse, UpdateUomData } from '@/schemas/uom';

// Creates a unit of the organization's own
export function createUom(data: CreateUomData): Promise<CreateUomResponse> {
  return axios.post<CreateUomResponse>('commerce-api/org/uom', data).then((r) => r.data);
}

// Updates a unit by ID
export function updateUom({ id, data }: { id: string; data: UpdateUomData }): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`commerce-api/org/uom/${id}`, data).then((r) => r.data);
}

// Turns a unit of the standard list on
export function turnOnUom(unCode: string): Promise<SuccessResponse> {
  return axios.put<SuccessResponse>(`commerce-api/org/uom/standard/${unCode}`).then((r) => r.data);
}

// Turns a unit of the standard list off
export function turnOffUom(unCode: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`commerce-api/org/uom/standard/${unCode}`).then((r) => r.data);
}

// Fetches the current page of a measure's units, by its key, from the saved table state
export function getMeasureUnitsTable(measure: string): Promise<UomTableResponse> {
  return axios.get<UomTableResponse>(`commerce-api/org/uom/measures/${measure}/units/table`).then((r) => r.data);
}

// Fetches the current page of packing units from the saved table state
export function getPackingUnitsTable(): Promise<UomTableResponse> {
  return axios.get<UomTableResponse>('commerce-api/org/uom/packing-units/table').then((r) => r.data);
}

// Deletes a unit of the organization's own by ID
export function deleteUom(id: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`commerce-api/org/uom/${id}`).then((r) => r.data);
}
