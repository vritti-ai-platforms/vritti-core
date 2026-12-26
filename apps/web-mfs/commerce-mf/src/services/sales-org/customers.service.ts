import axios from '@vritti/quantum-ui/axios';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type {
  CreateCustomerPayload,
  CustomerCreated,
  CustomersTableResponse,
  SetCustomerBlockedPayload,
  UpdateCustomerFormData,
} from '@/schemas/customers';

const BASE = 'commerce-api/so/customers';

// Fetches the sales organization's customers from the saved table state
export function getCustomersTable(): Promise<CustomersTableResponse> {
  return axios.get<CustomersTableResponse>(`${BASE}/table`, { showSuccessToast: false }).then((r) => r.data);
}

export function createCustomer(data: CreateCustomerPayload): Promise<CustomerCreated> {
  return axios.post<CreateResponse<CustomerCreated>>(BASE, data).then((r) => r.data.data);
}

export function updateCustomer({ id, data }: { id: string; data: UpdateCustomerFormData }): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${id}`, data).then((r) => r.data);
}

// Stops selling to a customer, with the reason, or starts again
export function setCustomerBlocked({ id, ...data }: SetCustomerBlockedPayload): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${id}/blocked`, data).then((r) => r.data);
}

export function deleteCustomer(id: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/${id}`).then((r) => r.data);
}
