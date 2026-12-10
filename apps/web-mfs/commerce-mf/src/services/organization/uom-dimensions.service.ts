import axios from '@vritti/quantum-ui/axios';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type {
  CreateUomDimensionData,
  UomDimensionCountData,
  UomDimensionData,
  UomDimensionDetailData,
  UpdateUomDimensionData,
} from '@/schemas/uom-dimensions';

export function getUomDimensionCount(): Promise<UomDimensionCountData> {
  return axios.get<UomDimensionCountData>('commerce-api/org/uom/dimensions/count').then((r) => r.data);
}

export function listUomDimensions(search?: string): Promise<UomDimensionData[]> {
  return axios
    .get<UomDimensionData[]>('commerce-api/org/uom/dimensions', { params: { search: search || undefined } })
    .then((r) => r.data);
}

export function getUomDimension(id: string): Promise<UomDimensionDetailData> {
  return axios.get<UomDimensionDetailData>(`commerce-api/org/uom/dimensions/${id}`).then((r) => r.data);
}

export function createUomDimension(data: CreateUomDimensionData): Promise<CreateResponse<UomDimensionData>> {
  return axios
    .post<CreateResponse<UomDimensionData>>('commerce-api/org/uom/dimensions', data, {
      successMessage: 'Dimension created.',
    })
    .then((r) => r.data);
}

export function updateUomDimension({
  id,
  data,
}: {
  id: string;
  data: UpdateUomDimensionData;
}): Promise<SuccessResponse> {
  return axios
    .patch<SuccessResponse>(`commerce-api/org/uom/dimensions/${id}`, data, {
      successMessage: 'Dimension updated.',
    })
    .then((r) => r.data);
}

export function deleteUomDimension(id: string): Promise<SuccessResponse> {
  return axios
    .delete<SuccessResponse>(`commerce-api/org/uom/dimensions/${id}`, {
      successMessage: 'Dimension deleted.',
    })
    .then((r) => r.data);
}
