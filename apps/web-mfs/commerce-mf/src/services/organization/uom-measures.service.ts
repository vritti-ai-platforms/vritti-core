import axios from '@vritti/quantum-ui/axios';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { CreateUomMeasureData, UomMeasureData, UomMeasureFormData } from '@/schemas/uom-measures';

// Creates a measure of the organization's own, with its main unit
export function createUomMeasure(data: CreateUomMeasureData): Promise<CreateResponse<UomMeasureData>> {
  return axios.post<CreateResponse<UomMeasureData>>('commerce-api/org/uom/measures', data).then((r) => r.data);
}

// Renames a measure of the organization's own
export function updateUomMeasure({ id, data }: { id: string; data: UomMeasureFormData }): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`commerce-api/org/uom/measures/${id}`, data).then((r) => r.data);
}

// Fetches a measure by its key
export function getUomMeasure(key: string): Promise<UomMeasureData> {
  return axios.get<UomMeasureData>(`commerce-api/org/uom/measures/${key}`).then((r) => r.data);
}

// Fetches the standard list's measures and the organization's own, narrowed by a search
export function getUomMeasures(search?: string): Promise<UomMeasureData[]> {
  return axios
    .get<UomMeasureData[]>('commerce-api/org/uom/measures', { params: search ? { search } : undefined })
    .then((r) => r.data);
}

// Deletes a measure of the organization's own by ID
export function deleteUomMeasure(id: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`commerce-api/org/uom/measures/${id}`).then((r) => r.data);
}
