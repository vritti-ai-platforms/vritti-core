import axios from '@vritti/quantum-ui/axios';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type {
  AddSupplierDeliveryCostPayload,
  SupplierDeliveryCostsTableResponse,
  UpdateSupplierDeliveryCostPayload,
} from '@/schemas/delivery-costs';
import type { QuotationsTableResponse } from '@/schemas/quotations';
import type { SourcingRuleTimelineTableResponse } from '@/schemas/sourcing-rules';
import type {
  CreatedSupplierPoEnrollment,
  CreateSupplierPoEnrollmentPayload,
  SetSitePaymentTermFormData,
  SetSupplierPoEnrollmentActiveVars,
  SetSupplierPoEnrollmentBlockedVars,
  SupplierPoEnrollment,
  SupplierPoEnrollmentCounts,
  SupplierPoEnrollmentsTableResponse,
  SupplierSitePaymentTerm,
  UpdateSupplierPoEnrollmentVars,
} from '@/schemas/supplier-po-enrollments';
import type {
  AddSupplierItemPricePayload,
  BulkSetSupplierItemPurchasingDataPayload,
  DeleteSupplierItemPurchasingDataPayload,
  PriceTimelineTableResponse,
  SetSupplierItemPurchasingDataPayload,
  SupplierItemPriceHistory,
  SupplierItemPriceRow,
  SupplierItemPurchasingDataTableResponse,
  UpdateSupplierItemPricePayload,
} from '@/schemas/suppliers';

const BASE = 'commerce-api/po/suppliers';

// Fetches the suppliers enrolled in the session purchasing organization for the data table
export function getSupplierPoEnrollmentsTable(): Promise<SupplierPoEnrollmentsTableResponse> {
  return axios.get<SupplierPoEnrollmentsTableResponse>(`${BASE}/table`).then((r) => r.data);
}

// Fetches a supplier's buying terms in the session purchasing organization
export function getSupplierPoEnrollment(supplierId: string): Promise<SupplierPoEnrollment> {
  return axios.get<SupplierPoEnrollment>(`${BASE}/${supplierId}`).then((r) => r.data);
}

// Fetches how many items, prices, sourcing rules and quotations a supplier has in the purchasing organization, one per tab
export function getSupplierPoEnrollmentCounts(supplierId: string): Promise<SupplierPoEnrollmentCounts> {
  return axios.get<SupplierPoEnrollmentCounts>(`${BASE}/${supplierId}/counts`).then((r) => r.data);
}

// Enrolls a supplier of the organization to the session purchasing organization with its buying terms
export function createSupplierPoEnrollment({
  supplierId,
  ...data
}: CreateSupplierPoEnrollmentPayload): Promise<CreateResponse<CreatedSupplierPoEnrollment>> {
  return axios.post<CreateResponse<CreatedSupplierPoEnrollment>>(`${BASE}/${supplierId}`, data).then((r) => r.data);
}

// Replaces a supplier's buying terms
export function updateSupplierPoEnrollment({
  supplierId,
  data,
}: UpdateSupplierPoEnrollmentVars): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${supplierId}`, data).then((r) => r.data);
}

// Activates or deactivates a supplier in the session purchasing organization
export function setSupplierPoEnrollmentActive({
  supplierId,
  isActive,
}: SetSupplierPoEnrollmentActiveVars): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${supplierId}/active`, { isActive }).then((r) => r.data);
}

// Blocks or unblocks buying from a supplier in the session purchasing organization
export function setSupplierPoEnrollmentBlocked({
  supplierId,
  purchasingBlocked,
}: SetSupplierPoEnrollmentBlockedVars): Promise<SuccessResponse> {
  return axios
    .patch<SuccessResponse>(`${BASE}/${supplierId}/purchasing-block`, { purchasingBlocked })
    .then((r) => r.data);
}

// Sets the payment term one receiving site's orders from one of our own sites carry
export function setSitePaymentTerm({
  supplierId,
  siteId,
  paymentTermId,
}: SetSitePaymentTermFormData & { supplierId: string }): Promise<SuccessResponse> {
  return axios
    .put<SuccessResponse>(`${BASE}/${supplierId}/site-payment-terms/${siteId}`, { paymentTermId })
    .then((r) => r.data);
}

// Fetches the receiving sites with a payment term of their own for what one of our own sites supplies
export function getSitePaymentTerms(supplierId: string): Promise<SupplierSitePaymentTerm[]> {
  return axios.get<SupplierSitePaymentTerm[]>(`${BASE}/${supplierId}/site-payment-terms`).then((r) => r.data);
}

// Removes a receiving site's own payment term
export function deleteSitePaymentTerm({
  supplierId,
  siteId,
}: {
  supplierId: string;
  siteId: string;
}): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/${supplierId}/site-payment-terms/${siteId}`).then((r) => r.data);
}

// Removes a supplier from the session purchasing organization
export function deleteSupplierPoEnrollment(supplierId: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/${supplierId}`).then((r) => r.data);
}

// Fetches the supplier's price lines at the site in the table's context, each with the price it pays there over time
export function getSupplierPricesTable(supplierId: string): Promise<PriceTimelineTableResponse> {
  return axios.get<PriceTimelineTableResponse>(`${BASE}/${supplierId}/prices/table`).then((r) => r.data);
}

// Fetches a supplier item's price windows in one currency, grouped by site, at the history's saved context
export function getSupplierItemPriceHistory(supplierId: string, itemId: string): Promise<SupplierItemPriceHistory> {
  return axios.get<SupplierItemPriceHistory>(`${BASE}/${supplierId}/items/${itemId}/price-history`).then((r) => r.data);
}

// Adds a validity-dated price of the purchasing organization, or an override at each given site of it
export function addSupplierItemPrice({
  supplierId,
  itemId,
  data,
}: {
  supplierId: string;
  itemId: string;
  data: AddSupplierItemPricePayload;
}): Promise<CreateResponse<SupplierItemPriceRow[]>> {
  return axios
    .post<CreateResponse<SupplierItemPriceRow[]>>(`${BASE}/${supplierId}/items/${itemId}/prices`, data)
    .then((r) => r.data);
}

// Updates a price's amount, scheme or end date
export function updateSupplierItemPrice({
  supplierId,
  itemId,
  priceId,
  data,
}: {
  supplierId: string;
  itemId: string;
  priceId: string;
  data: UpdateSupplierItemPricePayload;
}): Promise<SuccessResponse> {
  return axios
    .patch<SuccessResponse>(`${BASE}/${supplierId}/items/${itemId}/prices/${priceId}`, data)
    .then((r) => r.data);
}

// Deletes a price not yet in force
export function deleteSupplierItemPrice({
  supplierId,
  itemId,
  priceId,
}: {
  supplierId: string;
  itemId: string;
  priceId: string;
}): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/${supplierId}/items/${itemId}/prices/${priceId}`).then((r) => r.data);
}

// Fetches the supplier's items with their purchasing data at the level the table's site context names
export function getSupplierItemsTable(supplierId: string): Promise<SupplierItemPurchasingDataTableResponse> {
  return axios.get<SupplierItemPurchasingDataTableResponse>(`${BASE}/${supplierId}/items/table`).then((r) => r.data);
}

// Sets the supplier's items' own lead time or order quantities, for every site or one site
export function bulkSetSupplierItems({
  supplierId,
  data,
}: {
  supplierId: string;
  data: BulkSetSupplierItemPurchasingDataPayload;
}): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${supplierId}/items`, data).then((r) => r.data);
}

// Removes the supplier's items' purchasing data records, each at one site or every site, so their values fall back
export function deleteSupplierItems({
  supplierId,
  data,
}: {
  supplierId: string;
  data: DeleteSupplierItemPurchasingDataPayload;
}): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/${supplierId}/items`, { data }).then((r) => r.data);
}

// Sets a supplier item's own lead time and order quantities, for every site or one site
export function setSupplierItem({
  supplierId,
  itemId,
  data,
}: {
  supplierId: string;
  itemId: string;
  data: SetSupplierItemPurchasingDataPayload;
}): Promise<SuccessResponse> {
  return axios.put<SuccessResponse>(`${BASE}/${supplierId}/items/${itemId}`, data).then((r) => r.data);
}

// Fetches the supplier's sourcing timeline at the site the table's context names: a row per item
export function getSupplierSourcingRulesTable(supplierId: string): Promise<SourcingRuleTimelineTableResponse> {
  return axios.get<SourcingRuleTimelineTableResponse>(`${BASE}/${supplierId}/sourcing-rules/table`).then((r) => r.data);
}

// Fetches one page of a supplier's quotations to the purchasing organization
export function getSupplierQuotationsTable(supplierId: string): Promise<QuotationsTableResponse> {
  return axios.get<QuotationsTableResponse>(`${BASE}/${supplierId}/quotations/table`).then((r) => r.data);
}

// Fetches the freight, insurance and customs agreed with a supplier in the purchasing organization for the data table
export function getSupplierDeliveryCostsTable(supplierId: string): Promise<SupplierDeliveryCostsTableResponse> {
  return axios
    .get<SupplierDeliveryCostsTableResponse>(`${BASE}/${supplierId}/delivery-costs/table`)
    .then((r) => r.data);
}

// Adds a delivery cost agreed with a supplier
export function addSupplierDeliveryCost({
  supplierId,
  data,
}: {
  supplierId: string;
  data: AddSupplierDeliveryCostPayload;
}): Promise<CreateResponse<{ id: string }>> {
  return axios.post<CreateResponse<{ id: string }>>(`${BASE}/${supplierId}/delivery-costs`, data).then((r) => r.data);
}

// Changes how a supplier's delivery cost is charged, its breaks, who is paid and when it ends
export function updateSupplierDeliveryCost({
  supplierId,
  costId,
  data,
}: {
  supplierId: string;
  costId: string;
  data: UpdateSupplierDeliveryCostPayload;
}): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${supplierId}/delivery-costs/${costId}`, data).then((r) => r.data);
}

// Deletes a supplier's delivery cost
export function deleteSupplierDeliveryCost({
  supplierId,
  costId,
}: {
  supplierId: string;
  costId: string;
}): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/${supplierId}/delivery-costs/${costId}`).then((r) => r.data);
}
