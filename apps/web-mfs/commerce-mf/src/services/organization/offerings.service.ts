import axios from '@vritti/quantum-ui/axios';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type {
  AddBomLineData,
  BulkSetVariantsAttributeData,
  ChannelVariantsTableResponse,
  CreateAttributeData,
  CreateAttributeFromTemplateData,
  CreateChannelPagesData,
  CreateDimensionData,
  CreateDimensionFromTemplateData,
  CreatedVariantInventoryItem,
  CreateOfferingData,
  CreateVariantData,
  CreateVariantInventoryItemData,
  DeleteBomLineData,
  GenerateVariantsData,
  OfferingAttributeData,
  OfferingChannelTypeData,
  OfferingCounts,
  OfferingData,
  OfferingDimensionData,
  OfferingsTableResponse,
  OfferingVariantCounts,
  OfferingVariantData,
  OfferingVariantsTableResponse,
  PreviewCombinationsData,
  ReorderAttributesData,
  ReorderDimensionsData,
  SetOfferingFulfilmentData,
  SetOfferingTaxClassData,
  SetTargetAvailabilityData,
  SetVariantAttributesData,
  SetVariantFulfilmentData,
  SetVariantTaxClassData,
  UpdateAttributeData,
  UpdateBomLineData,
  UpdateDimensionData,
  UpdateOfferingFormData,
  UpsertAttributeValuesData,
  UpsertDimensionValuesData,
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

// Fetches how many dimensions, attributes and variants an offering has, one per tab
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

// Dimensions, in the order their codes appear in a derived code
export function getDimensions(offeringId: string): Promise<OfferingDimensionData[]> {
  return axios.get<OfferingDimensionData[]>(`${BASE}/${offeringId}/dimensions`).then((r) => r.data);
}

// Attributes, in the order a storefront renders them
export function getAttributes(offeringId: string): Promise<OfferingAttributeData[]> {
  return axios.get<OfferingAttributeData[]>(`${BASE}/${offeringId}/attributes`).then((r) => r.data);
}

// Appends a dimension seeded from a template — the copy keeps no link back to the template
export function createDimension({
  offeringId,
  ...data
}: CreateDimensionData): Promise<CreateResponse<OfferingDimensionData>> {
  return axios
    .post<CreateResponse<OfferingDimensionData>>(`${BASE}/${offeringId}/dimensions`, data)
    .then((r) => r.data);
}

// Appends an attribute defined inline; its values are set separately
export function createAttribute({
  offeringId,
  ...data
}: CreateAttributeData): Promise<CreateResponse<OfferingAttributeData>> {
  return axios
    .post<CreateResponse<OfferingAttributeData>>(`${BASE}/${offeringId}/attributes`, data)
    .then((r) => r.data);
}

// The template supplies code, name and values — only the reference is sent
export function createDimensionFromTemplate({
  offeringId,
  ...data
}: CreateDimensionFromTemplateData): Promise<CreateResponse<OfferingDimensionData>> {
  return axios
    .post<CreateResponse<OfferingDimensionData>>(`${BASE}/${offeringId}/dimensions/with-values-and-template`, data)
    .then((r) => r.data);
}

export function createAttributeFromTemplate({
  offeringId,
  ...data
}: CreateAttributeFromTemplateData): Promise<CreateResponse<OfferingAttributeData>> {
  return axios
    .post<CreateResponse<OfferingAttributeData>>(`${BASE}/${offeringId}/attributes/with-values-and-template`, data)
    .then((r) => r.data);
}

// Replaces a dimension's value set
export function upsertDimensionValues({ dimensionId, ...data }: UpsertDimensionValuesData): Promise<SuccessResponse> {
  return axios.put<SuccessResponse>(`${BASE}/dimensions/${dimensionId}/values`, data).then((r) => r.data);
}

// Replaces an attribute's value set
export function upsertAttributeValues({ attributeId, ...data }: UpsertAttributeValuesData): Promise<SuccessResponse> {
  return axios.put<SuccessResponse>(`${BASE}/attributes/${attributeId}/values`, data).then((r) => r.data);
}
// Position drives code segment order, so the whole ordered list travels together
export function reorderDimensions({ offeringId, dimensionIds }: ReorderDimensionsData): Promise<SuccessResponse> {
  return axios.put<SuccessResponse>(`${BASE}/${offeringId}/dimensions/order`, { dimensionIds }).then((r) => r.data);
}

export function reorderAttributes({ offeringId, attributeIds }: ReorderAttributesData): Promise<SuccessResponse> {
  return axios.put<SuccessResponse>(`${BASE}/${offeringId}/attributes/order`, { attributeIds }).then((r) => r.data);
}

export function deleteDimension(id: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/dimensions/${id}`).then((r) => r.data);
}

export function deleteAttribute(id: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/attributes/${id}`).then((r) => r.data);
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

// Replaces only the named attribute's values on every selected variant, leaving the rest alone
export function bulkSetVariantsAttribute({
  offeringId,
  ...data
}: BulkSetVariantsAttributeData): Promise<SuccessResponse> {
  return axios.put<SuccessResponse>(`${BASE}/${offeringId}/variants/attributes`, data).then((r) => r.data);
}

// Replaces every attribute value this variant carries; the attribute each belongs to is derived server-side, and an
// empty list clears them
export function setVariantAttributes({ variantId, valueIds }: SetVariantAttributesData): Promise<SuccessResponse> {
  return axios.put<SuccessResponse>(`${BASE}/variants/${variantId}/attributes`, { valueIds }).then((r) => r.data);
}

export function setVariantTaxClass({ variantId, taxClassId }: SetVariantTaxClassData): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/variants/${variantId}/tax-class`, { taxClassId }).then((r) => r.data);
}

export function clearVariantTaxClass(variantId: string): Promise<SuccessResponse> {
  return axios.delete<SuccessResponse>(`${BASE}/variants/${variantId}/tax-class`).then((r) => r.data);
}

// Renames a dimension; its code is fixed because every derived code carries it
export function updateDimension({ id, name }: UpdateDimensionData): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/dimensions/${id}`, { name }).then((r) => r.data);
}

// Renames an attribute; its code is fixed because a storefront filters on it
export function updateAttribute({ id, name }: UpdateAttributeData): Promise<SuccessResponse> {
  return axios.patch<SuccessResponse>(`${BASE}/attributes/${id}`, { name }).then((r) => r.data);
}

// Where this offering sells, a row per channel
export function getOfferingChannels(offeringId: string): Promise<OfferingChannelTypeData[]> {
  return axios
    .get<OfferingChannelTypeData[]>(`${BASE}/${offeringId}/channels`, { showSuccessToast: false })
    .then((r) => r.data);
}

export function getChannelVariantsTable(
  offeringId: string,
  channelType: string,
  targetId: string,
): Promise<ChannelVariantsTableResponse> {
  return axios
    .get<ChannelVariantsTableResponse>(
      `${BASE}/${offeringId}/channels/${channelType}/targets/${targetId}/variants/table`,
      { showSuccessToast: false },
    )
    .then((r) => r.data);
}

export function setTargetAvailability({
  offeringId,
  channelType,
  targetId,
  variantId,
  availableHere,
}: SetTargetAvailabilityData): Promise<SuccessResponse> {
  return axios
    .patch<SuccessResponse>(
      `${BASE}/${offeringId}/channels/${channelType}/targets/${targetId}/variants/${variantId}/availability`,
      { availableHere },
    )
    .then((r) => r.data);
}

export function createChannelPages({
  offeringId,
  channelType,
  targetId,
  variantCodes,
}: CreateChannelPagesData): Promise<SuccessResponse> {
  return axios
    .post<SuccessResponse>(`${BASE}/${offeringId}/channels/${channelType}/targets/${targetId}/pages`, { variantCodes })
    .then((r) => r.data);
}
