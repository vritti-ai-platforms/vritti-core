import axios from '@vritti/quantum-ui/axios';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type {
  AddBomLineData,
  AddOfferingPropertyData,
  BulkSetVariantsPropertyValuesData,
  CreatedVariantInventoryItem,
  CreateOfferingData,
  CreateVariantData,
  CreateVariantInventoryItemData,
  DeleteBomLineData,
  GenerateVariantsData,
  OfferingCounts,
  OfferingData,
  OfferingPropertyData,
  OfferingsTableResponse,
  OfferingVariantCounts,
  OfferingVariantData,
  OfferingVariantsTableResponse,
  PreviewCombinationsData,
  RemoveOfferingPropertyData,
  ReorderOfferingVariantOptionsData,
  SetOfferingFulfilmentData,
  SetOfferingPropertyValuesData,
  SetOfferingPropertyVariantData,
  SetOfferingTaxClassData,
  SetVariantFulfilmentData,
  SetVariantPropertyValuesData,
  SetVariantTaxClassData,
  UpdateBomLineData,
  UpdateOfferingFormData,
  VariantBomData,
  VariantCombinationsData,
} from '@/schemas/offerings';

const BASE = 'commerce-api/org/offerings';

// Every offering this workspace can reach — its own plus those owned above it
export function getOfferingsTable(): Promise<OfferingsTableResponse> {
  return axios.get<OfferingsTableResponse>(`${BASE}/table`, { showSuccessToast: false }).then((r) => r.data);
}

export function getOffering(id: string): Promise<OfferingData> {
  return axios.get<OfferingData>(`${BASE}/${id}`).then((r) => r.data);
}

// Fetches how many variant options and variants an offering has, one per tab
export function getOfferingCounts(id: string): Promise<OfferingCounts> {
  return axios.get<OfferingCounts>(`${BASE}/${id}/counts`).then((r) => r.data);
}

export function createOffering(data: CreateOfferingData): Promise<CreateResponse<OfferingData>> {
  return axios.post<CreateResponse<OfferingData>>(BASE, data).then((r) => r.data);
}

export function updateOffering({ id, data }: { id: string; data: UpdateOfferingFormData }): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${id}`, data).then((r) => r.data);
}

export function setOfferingStatus({ id, isActive }: { id: string; isActive: boolean }): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${id}/status`, { isActive }).then((r) => r.data);
}

export function bulkSetOfferingsStatus({
  ids,
  isActive,
}: {
  ids: string[];
  isActive: boolean;
}): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/status`, { ids, isActive }).then((r) => r.data);
}

export function deleteOffering(id: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/${id}`).then((r) => r.data);
}

// Variants with their dimension values and bill of materials
export function getVariant(variantId: string): Promise<OfferingVariantData> {
  return axios.get<OfferingVariantData>(`${BASE}/variants/${variantId}`).then((r) => r.data);
}

// Fetches how many bill-of-materials lines a variant has, one per tab
export function getVariantCounts(variantId: string): Promise<OfferingVariantCounts> {
  return axios.get<OfferingVariantCounts>(`${BASE}/variants/${variantId}/counts`).then((r) => r.data);
}

export function getVariantsTable(offeringId: string): Promise<OfferingVariantsTableResponse> {
  return axios
    .get<OfferingVariantsTableResponse>(`${BASE}/${offeringId}/variants/table`, { showSuccessToast: false })
    .then((r) => r.data);
}

export function getVariants(offeringId: string): Promise<OfferingVariantData[]> {
  return axios.get<OfferingVariantData[]>(`${BASE}/${offeringId}/variants`).then((r) => r.data);
}

export function previewVariantCombinations({
  offeringId,
  ...data
}: PreviewCombinationsData): Promise<VariantCombinationsData> {
  return axios
    .post<VariantCombinationsData>(`${BASE}/${offeringId}/variants/combinations`, data, { showSuccessToast: false })
    .then((r) => r.data);
}

// Additive — combinations that already exist are skipped, never recreated One combination added by hand; the server
// derives the code exactly as generation would
export function createVariant({
  offeringId,
  ...data
}: CreateVariantData): Promise<CreateResponse<OfferingVariantData>> {
  return axios.post<CreateResponse<OfferingVariantData>>(`${BASE}/${offeringId}/variants`, data).then((r) => r.data);
}

export function generateVariants({ offeringId, ...data }: GenerateVariantsData): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`${BASE}/${offeringId}/variants/generate`, data).then((r) => r.data);
}

export function updateVariant({
  id,
  data,
}: {
  id: string;
  data: { name?: string; externalSku?: string | null; isActive?: boolean };
}): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/variants/${id}`, data).then((r) => r.data);
}

export function bulkClearVariantsTaxClass({
  offeringId,
  ids,
}: {
  offeringId: string;
  ids: string[];
}): Promise<SuccessResponse> {
  return axios
    .delete<SuccessResponse>(`${BASE}/${offeringId}/variants/tax-class`, { data: { ids } })
    .then((r) => r.data);
}

export function bulkSetVariantsTaxClass({
  offeringId,
  ids,
  taxClassId,
}: {
  offeringId: string;
  ids: string[];
  taxClassId: string;
}): Promise<SuccessResponse> {
  return axios
    .patch<SuccessResponse>(`${BASE}/${offeringId}/variants/tax-class`, { ids, taxClassId })
    .then((r) => r.data);
}

export function bulkSetVariantsStatus({
  offeringId,
  ids,
  isActive,
}: {
  offeringId: string;
  ids: string[];
  isActive: boolean;
}): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${offeringId}/variants/status`, { ids, isActive }).then((r) => r.data);
}

// Replaces a variant's bill of materials as a set

export function deleteVariant(id: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/variants/${id}`).then((r) => r.data);
}

// Deletes many variants of one offering in one call, refused whole while any of them cannot go
export function bulkDeleteVariants({
  offeringId,
  ids,
}: {
  offeringId: string;
  ids: string[];
}): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/${offeringId}/variants`, { data: { ids } }).then((r) => r.data);
}

// Creates the inventory item this variant resolves to and links it as the variant's component.
export function createInventoryItem({
  variantId,
  ...data
}: CreateVariantInventoryItemData): Promise<CreateResponse<CreatedVariantInventoryItem>> {
  return axios
    .post<CreateResponse<CreatedVariantInventoryItem>>(`${BASE}/variants/${variantId}/bom/inventory-item`, data)
    .then((r) => r.data);
}

// Links the item already carrying this variant's code — the server resolves it, so nothing is named here
export function addSuggestedComponent(variantId: string): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`${BASE}/variants/${variantId}/bom/suggested`).then((r) => r.data);
}

// One component at a time — the whole-list replace could silently drop a concurrent edit The components plus the
// code-matched suggestion — its own read, so the variant page does not carry it
export function getVariantBom(variantId: string): Promise<VariantBomData> {
  return axios.get<VariantBomData>(`${BASE}/variants/${variantId}/bom/lines`).then((r) => r.data);
}

export function addBomLine({ variantId, ...data }: AddBomLineData): Promise<SuccessResponse> {
  return axios.post<SuccessResponse>(`${BASE}/variants/${variantId}/bom/lines`, data).then((r) => r.data);
}

export function updateBomLine({ variantId, lineId, ...data }: UpdateBomLineData): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/variants/${variantId}/bom/lines/${lineId}`, data).then((r) => r.data);
}

export function deleteBomLine({ variantId, lineId }: DeleteBomLineData): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/variants/${variantId}/bom/lines/${lineId}`).then((r) => r.data);
}

// Its own endpoint: setting it cascades to every variant that has not pinned its own fulfilment type
export function setOfferingFulfilment({ id, fulfilmentType }: SetOfferingFulfilmentData): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${id}/fulfilment`, { fulfilmentType }).then((r) => r.data);
}

export function setVariantFulfilment({
  variantId,
  fulfilmentType,
}: SetVariantFulfilmentData): Promise<SuccessResponse> {
  return axios
    .patch<SuccessResponse>(`${BASE}/variants/${variantId}/fulfilment`, { fulfilmentType })
    .then((r) => r.data);
}

export function clearVariantFulfilment(variantId: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/variants/${variantId}/fulfilment`).then((r) => r.data);
}

// Its own endpoint: setting it cascades to every variant that has not pinned its own tax class
export function setOfferingTaxClass({ id, taxClassId }: SetOfferingTaxClassData): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/${id}/tax-class`, { taxClassId }).then((r) => r.data);
}

export function setVariantTaxClass({ variantId, taxClassId }: SetVariantTaxClassData): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/variants/${variantId}/tax-class`, { taxClassId }).then((r) => r.data);
}

export function clearVariantTaxClass(variantId: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/variants/${variantId}/tax-class`).then((r) => r.data);
}

// Fetches every property an offering has, from its category or chosen on it, with the values it holds
export function getOfferingProperties(offeringId: string): Promise<OfferingPropertyData[]> {
  return axios.get<OfferingPropertyData[]>(`${BASE}/${offeringId}/properties`).then((r) => r.data);
}

// Puts a property directly on one offering
export function addOfferingProperty({
  offeringId,
  propertyId,
}: AddOfferingPropertyData): Promise<CreateResponse<{ id: string }>> {
  return axios
    .post<CreateResponse<{ id: string }>>(`${BASE}/${offeringId}/properties`, { propertyId })
    .then((r) => r.data);
}

// Replaces what an offering holds for one property
export function setOfferingPropertyValues({
  offeringId,
  propertyId,
  ...entries
}: SetOfferingPropertyValuesData): Promise<SuccessResponse> {
  return axios
    .put<SuccessResponse>(`${BASE}/${offeringId}/properties/${propertyId}/values`, entries)
    .then((r) => r.data);
}

// Marks or unmarks a property as one the offering's variants are made from
export function setOfferingPropertyVariant({
  offeringId,
  propertyId,
  isVariant,
}: SetOfferingPropertyVariantData): Promise<SuccessResponse> {
  return axios
    .patch<SuccessResponse>(`${BASE}/${offeringId}/properties/${propertyId}/variant`, { isVariant })
    .then((r) => r.data);
}

// Sets the order of an offering's variant options
export function reorderOfferingVariantOptions({
  offeringId,
  propertyIds,
}: ReorderOfferingVariantOptionsData): Promise<SuccessResponse> {
  return axios
    .put<SuccessResponse>(`${BASE}/${offeringId}/properties/variant-options/order`, { propertyIds })
    .then((r) => r.data);
}

// Takes a property chosen on an offering off it
export function removeOfferingProperty({
  offeringId,
  propertyId,
}: RemoveOfferingPropertyData): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/${offeringId}/properties/${propertyId}`).then((r) => r.data);
}

// Replaces what one variant holds of its own for a property its offering has
export function setVariantPropertyValues({
  variantId,
  propertyId,
  ...entries
}: SetVariantPropertyValuesData): Promise<SuccessResponse> {
  return axios
    .put<SuccessResponse>(`${BASE}/variants/${variantId}/properties/${propertyId}/values`, entries)
    .then((r) => r.data);
}

// Sets one property across many variants of one offering
export function bulkSetVariantsPropertyValues({
  offeringId,
  propertyId,
  ...data
}: BulkSetVariantsPropertyValuesData): Promise<SuccessResponse> {
  return axios
    .put<SuccessResponse>(`${BASE}/${offeringId}/variants/properties/${propertyId}/values`, data)
    .then((r) => r.data);
}
