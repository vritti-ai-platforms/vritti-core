import axios from '@vritti/quantum-ui/axios';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type {
  CreatedSupplierLeEnrollment,
  CreateSupplierLeEnrollmentPayload,
  SetSupplierLeEnrollmentActiveVars,
  SetSupplierLeEnrollmentPaymentBlockedVars,
  SetSupplierLeEnrollmentPostingBlockedVars,
  SupplierLeEnrollment,
  SupplierLeEnrollmentsTableResponse,
  UpdateSupplierLeEnrollmentVars,
} from '@/schemas/supplier-le-enrollments';
import type { SupplierPoEnrollment } from '@/schemas/supplier-po-enrollments';

const BASE = 'commerce-api/le/suppliers';

// Fetches the suppliers enrolled in the session legal entity for the data table
export function getSupplierLeEnrollmentsTable(): Promise<SupplierLeEnrollmentsTableResponse> {
  return axios.get<SupplierLeEnrollmentsTableResponse>(`${BASE}/table`).then((r) => r.data);
}

// Fetches a supplier's legal-entity data
export function getSupplierLeEnrollment(supplierId: string): Promise<SupplierLeEnrollment> {
  return axios.get<SupplierLeEnrollment>(`${BASE}/${supplierId}`).then((r) => r.data);
}

// The supplier's buying terms in each purchasing organization serving the legal entity, read-only
export function getSupplierPoEnrollmentTerms(supplierId: string): Promise<SupplierPoEnrollment[]> {
  return axios.get<SupplierPoEnrollment[]>(`${BASE}/${supplierId}/po-enrollments`).then((r) => r.data);
}

// Enrolls a supplier of the organization to the session legal entity
export function createSupplierLeEnrollment(
  data: CreateSupplierLeEnrollmentPayload,
): Promise<CreateResponse<CreatedSupplierLeEnrollment>> {
  return axios.post<CreateResponse<CreatedSupplierLeEnrollment>>(BASE, data).then((r) => r.data);
}

// Updates a supplier's invoice terms without a PO, payment method and pay-to bank account
export function updateSupplierLeEnrollment({
  supplierId,
  data,
}: UpdateSupplierLeEnrollmentVars): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${supplierId}`, data).then((r) => r.data);
}

// Activates or deactivates a supplier in the legal entity
export function setSupplierLeEnrollmentActive({
  supplierId,
  isActive,
}: SetSupplierLeEnrollmentActiveVars): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${supplierId}/active`, { isActive }).then((r) => r.data);
}

// Holds or releases payments to a supplier from the legal entity
export function setSupplierLeEnrollmentPaymentBlocked({
  supplierId,
  paymentBlocked,
}: SetSupplierLeEnrollmentPaymentBlockedVars): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${supplierId}/payment-block`, { paymentBlocked }).then((r) => r.data);
}

// Blocks or unblocks posting a supplier's invoices and payments in the legal entity
export function setSupplierLeEnrollmentPostingBlocked({
  supplierId,
  postingBlocked,
}: SetSupplierLeEnrollmentPostingBlockedVars): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${supplierId}/posting-block`, { postingBlocked }).then((r) => r.data);
}

// Removes a supplier from the legal entity
export function deleteSupplierLeEnrollment(supplierId: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/${supplierId}`).then((r) => r.data);
}
