import axios from '@vritti/quantum-ui/axios';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type {
  CreatedSupplierLegalEntity,
  CreateSupplierLegalEntityPayload,
  SetSupplierLegalEntityActiveVars,
  SetSupplierLegalEntityPaymentBlockedVars,
  SetSupplierLegalEntityPostingBlockedVars,
  SupplierLegalEntitiesTableResponse,
  SupplierLegalEntity,
  UpdateSupplierLegalEntityVars,
} from '@/schemas/supplier-legal-entities';
import type { SupplierPurchasingOrg } from '@/schemas/supplier-purchasing-orgs';

const BASE = 'commerce-api/le/suppliers';

// Fetches the suppliers extended to the session legal entity for the data table
export function getSupplierLegalEntitiesTable(): Promise<SupplierLegalEntitiesTableResponse> {
  return axios.get<SupplierLegalEntitiesTableResponse>(`${BASE}/table`).then((r) => r.data);
}

// Fetches a supplier's legal-entity data
export function getSupplierLegalEntity(supplierId: string): Promise<SupplierLegalEntity> {
  return axios.get<SupplierLegalEntity>(`${BASE}/${supplierId}`).then((r) => r.data);
}

// The supplier's buying terms in each purchasing organization serving the legal entity, read-only
export function getSupplierPurchasingOrgTerms(supplierId: string): Promise<SupplierPurchasingOrg[]> {
  return axios.get<SupplierPurchasingOrg[]>(`${BASE}/${supplierId}/purchasing-orgs`).then((r) => r.data);
}

// Extends a supplier of the organization to the session legal entity
export function createSupplierLegalEntity(
  data: CreateSupplierLegalEntityPayload,
): Promise<CreateResponse<CreatedSupplierLegalEntity>> {
  return axios.post<CreateResponse<CreatedSupplierLegalEntity>>(BASE, data).then((r) => r.data);
}

// Updates a supplier's invoice terms without a PO, payment method and pay-to bank account
export function updateSupplierLegalEntity({
  supplierId,
  data,
}: UpdateSupplierLegalEntityVars): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${supplierId}`, data).then((r) => r.data);
}

// Activates or deactivates a supplier in the legal entity
export function setSupplierLegalEntityActive({
  supplierId,
  isActive,
}: SetSupplierLegalEntityActiveVars): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${supplierId}/active`, { isActive }).then((r) => r.data);
}

// Holds or releases payments to a supplier from the legal entity
export function setSupplierLegalEntityPaymentBlocked({
  supplierId,
  paymentBlocked,
}: SetSupplierLegalEntityPaymentBlockedVars): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${supplierId}/payment-block`, { paymentBlocked }).then((r) => r.data);
}

// Blocks or unblocks posting a supplier's invoices and payments in the legal entity
export function setSupplierLegalEntityPostingBlocked({
  supplierId,
  postingBlocked,
}: SetSupplierLegalEntityPostingBlockedVars): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${supplierId}/posting-block`, { postingBlocked }).then((r) => r.data);
}

// Removes a supplier from the legal entity
export function deleteSupplierLegalEntity(supplierId: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/${supplierId}`).then((r) => r.data);
}
