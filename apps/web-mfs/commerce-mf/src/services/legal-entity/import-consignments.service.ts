import axios from '@vritti/quantum-ui/axios';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type {
  AddImportCostVars,
  AddImportDeliveriesVars,
  CreateCustomsDeclarationVars,
  CreatedImportConsignment,
  CreateImportConsignmentPayload,
  CustomsDeclaration,
  CustomsDeclarationVars,
  DeleteImportCostVars,
  ImportConsignment,
  ImportConsignmentCounts,
  ImportConsignmentLine,
  ImportConsignmentsTableResponse,
  ImportCost,
  ImportWorkings,
  RecordDutyPaymentVars,
  RemoveImportDeliveryVars,
  SetAssessedChargeVars,
  SetDeclaredValueVars,
  SetImportConsignmentStatusVars,
  UpdateCustomsDeclarationVars,
  UpdateImportConsignmentVars,
  UpdateImportCostVars,
  UpdateImportLineVars,
} from '@/schemas/import-consignments';

const BASE = 'commerce-api/le/import-consignments';

// Fetches the consignments of the legal entity's sites for the data table
export function getImportConsignmentsTable(): Promise<ImportConsignmentsTableResponse> {
  return axios.get<ImportConsignmentsTableResponse>(`${BASE}/table`).then((r) => r.data);
}

// Fetches one consignment
export function getImportConsignment(id: string): Promise<ImportConsignment> {
  return axios.get<ImportConsignment>(`${BASE}/${id}`).then((r) => r.data);
}

// Fetches how many rows each of a consignment's tabs lists
export function getImportConsignmentCounts(id: string): Promise<ImportConsignmentCounts> {
  return axios.get<ImportConsignmentCounts>(`${BASE}/${id}/counts`).then((r) => r.data);
}

// Fetches a consignment's goods
export function getImportConsignmentLines(id: string): Promise<ImportConsignmentLine[]> {
  return axios.get<ImportConsignmentLine[]>(`${BASE}/${id}/lines`).then((r) => r.data);
}

// Fetches how a consignment's duty and costs work out
export function getImportWorkings(id: string): Promise<ImportWorkings> {
  return axios.get<ImportWorkings>(`${BASE}/${id}/workings`).then((r) => r.data);
}

// Fetches a consignment's costs
export function getImportCosts(id: string): Promise<ImportCost[]> {
  return axios.get<ImportCost[]>(`${BASE}/${id}/costs`).then((r) => r.data);
}

// Fetches a consignment's customs declarations
export function getCustomsDeclarations(id: string): Promise<CustomsDeclaration[]> {
  return axios.get<CustomsDeclaration[]>(`${BASE}/${id}/declarations`).then((r) => r.data);
}

// Puts deliveries coming to a site from abroad on a new consignment
export function createImportConsignment(
  data: CreateImportConsignmentPayload,
): Promise<CreateResponse<CreatedImportConsignment>> {
  return axios.post<CreateResponse<CreatedImportConsignment>>(BASE, data).then((r) => r.data);
}

// Changes a consignment's delivery terms, transport document, arrival or notes
export function updateImportConsignment({ id, data }: UpdateImportConsignmentVars): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${id}`, data).then((r) => r.data);
}

// Moves a consignment along its way
export function setImportConsignmentStatus({ id, status }: SetImportConsignmentStatusVars): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`${BASE}/${id}/status`, { status }).then((r) => r.data);
}

// Puts more deliveries on a consignment
export function addImportDeliveries({
  consignmentId,
  inboundDeliveryIds,
}: AddImportDeliveriesVars): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`${BASE}/${consignmentId}/deliveries`, { inboundDeliveryIds }).then((r) => r.data);
}

// Takes a delivery off a consignment
export function removeImportDelivery({
  consignmentId,
  inboundDeliveryId,
}: RemoveImportDeliveryVars): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/${consignmentId}/deliveries/${inboundDeliveryId}`).then((r) => r.data);
}

// Corrects a line's commodity code or country of origin
export function updateImportLine({ consignmentId, lineId, data }: UpdateImportLineVars): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${consignmentId}/lines/${lineId}`, data).then((r) => r.data);
}

// Adds a cost to a consignment
export function addImportCost({ consignmentId, data }: AddImportCostVars): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`${BASE}/${consignmentId}/costs`, data).then((r) => r.data);
}

// Changes a cost of a consignment
export function updateImportCost({ consignmentId, costId, data }: UpdateImportCostVars): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${consignmentId}/costs/${costId}`, data).then((r) => r.data);
}

// Takes a cost off a consignment
export function deleteImportCost({ consignmentId, costId }: DeleteImportCostVars): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/${consignmentId}/costs/${costId}`).then((r) => r.data);
}

// Drafts a consignment's customs declaration, or an amendment of it
export function createCustomsDeclaration({
  consignmentId,
  data,
}: CreateCustomsDeclarationVars): Promise<CreateResponse<{ id: string; declarationNumber: string }>> {
  return axios
    .post<CreateResponse<{ id: string; declarationNumber: string }>>(`${BASE}/${consignmentId}/declarations`, data)
    .then((r) => r.data);
}

// Changes a draft declaration
export function updateCustomsDeclaration({
  consignmentId,
  declarationId,
  data,
}: UpdateCustomsDeclarationVars): Promise<SuccessResponse> {
  return axios
    .patch<SuccessResponse>(`${BASE}/${consignmentId}/declarations/${declarationId}`, data)
    .then((r) => r.data);
}

// Sets the customs value of a draft declaration's line
export function setDeclaredValue({
  consignmentId,
  declarationId,
  lineId,
  customsValue,
}: SetDeclaredValueVars): Promise<SuccessResponse> {
  return axios
    .patch<SuccessResponse>(`${BASE}/${consignmentId}/declarations/${declarationId}/lines/${lineId}`, { customsValue })
    .then((r) => r.data);
}

// Sets what customs assessed for a charge on a draft declaration
export function setAssessedCharge({
  consignmentId,
  declarationId,
  chargeId,
  assessedAmount,
}: SetAssessedChargeVars): Promise<SuccessResponse> {
  return axios
    .patch<SuccessResponse>(`${BASE}/${consignmentId}/declarations/${declarationId}/charges/${chargeId}`, {
      assessedAmount,
    })
    .then((r) => r.data);
}

// Posts a draft declaration as what customs assessed
export function postCustomsDeclaration({
  consignmentId,
  declarationId,
}: CustomsDeclarationVars): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`${BASE}/${consignmentId}/declarations/${declarationId}/post`).then((r) => r.data);
}

// Records when we paid customs ourselves
export function recordDutyPayment({
  consignmentId,
  declarationId,
  data,
}: RecordDutyPaymentVars): Promise<SuccessResponse> {
  return axios
    .post<SuccessResponse>(`${BASE}/${consignmentId}/declarations/${declarationId}/payment`, data)
    .then((r) => r.data);
}

// Deletes a draft declaration
export function deleteCustomsDeclaration({
  consignmentId,
  declarationId,
}: CustomsDeclarationVars): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/${consignmentId}/declarations/${declarationId}`).then((r) => r.data);
}

// Deletes a consignment
export function deleteImportConsignment(id: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/${id}`).then((r) => r.data);
}
