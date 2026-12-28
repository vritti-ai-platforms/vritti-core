import axios from '@vritti/quantum-ui/axios';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type {
  AddOutboundDeliveryPackageMaterialsVars,
  AddOutboundDeliveryPackageMaterialVars,
  ChangeOutboundDeliveryPickPayload,
  CreatedOutboundDeliveryPackage,
  CreatedOutboundDeliveryPackageMaterial,
  CreateOutboundDeliveryPackageVars,
  CreateOutboundDeliveryShipmentVars,
  DamagedOutboundDeliveryPick,
  DeleteOutboundDeliveryPackageVars,
  MaterialReturn,
  MoveOutboundDeliveryPackageVars,
  OutboundDeliveriesTableResponse,
  OutboundDeliveryCounts,
  OutboundDeliveryData,
  OutboundDeliveryDetail,
  OutboundDeliveryLabelsFileVars,
  OutboundDeliveryNotPackedTableResponse,
  OutboundDeliveryPackageLocation,
  OutboundDeliveryPackageVars,
  OutboundDeliveryPickList,
  OutboundDeliveryShipment,
  OutboundDeliveryShipmentLabelFileRef,
  OutboundDeliveryShipmentLabels,
  OutboundDeliveryShipmentRef,
  OutboundDeliveryShipmentStatus,
  OutboundDeliveryShipmentTracking,
  OutboundDeliveryShipping,
  OutboundDeliveryShippingEstimates,
  OutboundDeliveryStatus,
  OutboundDeliveryTransportDocument,
  PackageMaterialCandidatesTableResponse,
  RemoveOutboundDeliveryPackageMaterialVars,
  RestockParams,
  ReverseOutboundDeliveryVars,
  SealOutboundDeliveryPackageVars,
  SetOutboundDeliveryTransportDocumentVars,
  UndoOutboundDeliveryPackingVars,
  UndoOutboundDeliveryPickListVars,
  UnpackOutboundDeliveryPackageItemVars,
  UpdateOutboundDeliveryPackageMaterialVars,
  VerifyOutboundDeliveryPickPayload,
  WeighOutboundDeliveryPickVars,
} from '@/schemas/outbound-deliveries';

// Returns a delivery with its lines and the order or PO each is for
export function getOutboundDelivery(id: string): Promise<OutboundDeliveryDetail> {
  return axios
    .get<OutboundDeliveryDetail>(`commerce-api/site/outbound-deliveries/${id}`, { showSuccessToast: false })
    .then((r) => r.data);
}

// Returns a page of the site's deliveries in the user's saved view
export function getOutboundDeliveriesTable(): Promise<OutboundDeliveriesTableResponse> {
  return axios
    .get<OutboundDeliveriesTableResponse>('commerce-api/site/outbound-deliveries/table', { showSuccessToast: false })
    .then((r) => r.data);
}

// Counts the site's deliveries per tab
export function getOutboundDeliveryCounts(): Promise<OutboundDeliveryCounts> {
  return axios
    .get<OutboundDeliveryCounts>('commerce-api/site/outbound-deliveries/counts', { showSuccessToast: false })
    .then((r) => r.data);
}

// Starts packing a delivery, or hands over one nobody ships
export function updateOutboundDeliveryStatus({
  id,
  ...payload
}: {
  id: string;
  status: OutboundDeliveryStatus;
  damagedPicks?: DamagedOutboundDeliveryPick[];
}): Promise<OutboundDeliveryData> {
  return axios
    .post<OutboundDeliveryData>(`commerce-api/site/outbound-deliveries/${id}/status`, payload)
    .then((r) => r.data);
}

const OUTBOUND_DELIVERY_LABELS_FILE_TIMEOUT_MS = 5 * 60_000;

// Moves the delivery's shipment to its next shipment status; the delivery follows it
export function updateOutboundDeliveryShipmentStatus({
  id,
  ...payload
}: {
  id: string;
  shipmentStatus: OutboundDeliveryShipmentStatus;
  damagedPicks?: DamagedOutboundDeliveryPick[];
  shippingLocationId?: string;
  packageLocations?: OutboundDeliveryPackageLocation[];
  materialReturns?: MaterialReturn[];
}): Promise<OutboundDeliveryData> {
  return axios
    .post<OutboundDeliveryData>(`commerce-api/site/outbound-deliveries/${id}/shipment-status`, payload)
    .then((r) => r.data);
}

// Ends the delivery's packing with some picks unverified: those named damaged are written off, the rest go back to
// stock. A shipped order moves through its shipment status, a delivery nobody ships through its own
export function completeOutboundDeliveryPacking({
  id,
  shipped,
  damagedPicks,
  shippingLocationId,
  packageLocations,
}: {
  id: string;
  shipped: boolean;
  damagedPicks: DamagedOutboundDeliveryPick[];
  // Where the packed order waits for its courier, for a delivery that is shipped: one area for every package, or one
  // per package
  shippingLocationId?: string;
  packageLocations?: OutboundDeliveryPackageLocation[];
}): Promise<unknown> {
  return shipped
    ? updateOutboundDeliveryShipmentStatus({
        id,
        shipmentStatus: 'PICKUP_PENDING',
        damagedPicks,
        shippingLocationId,
        packageLocations,
      })
    : updateOutboundDeliveryStatus({ id, status: 'SHIPPED', damagedPicks });
}

// Sends a delivery in Packing in progress back to Unfulfilled, deleting its packages and freeing its stock
export function undoOutboundDeliveryPickList({
  id,
  ...payload
}: UndoOutboundDeliveryPickListVars): Promise<SuccessResponse> {
  return axios
    .post<SuccessResponse>(`commerce-api/site/outbound-deliveries/${id}/undo/pick-list`, payload)
    .then((r) => r.data);
}

// Sends a delivery in Shipment pending back to Packing in progress, keeping or moving its packed stock
export function undoOutboundDeliveryPacking({
  id,
  ...payload
}: UndoOutboundDeliveryPackingVars): Promise<SuccessResponse> {
  return axios
    .post<SuccessResponse>(`commerce-api/site/outbound-deliveries/${id}/undo/packing`, payload)
    .then((r) => r.data);
}

// What to pick for the delivery and where each item is stored
export function getOutboundDeliveryPickList(id: string): Promise<OutboundDeliveryPickList> {
  return axios
    .get<OutboundDeliveryPickList>(`commerce-api/site/outbound-deliveries/${id}/pick-list`, { showSuccessToast: false })
    .then((r) => r.data);
}

// Moves one pick of the delivery to other stock of the same item; answers with the pick list as it now reads
export function changeOutboundDeliveryPick({
  id,
  allocationId,
  ...payload
}: { id: string; allocationId: string } & ChangeOutboundDeliveryPickPayload): Promise<OutboundDeliveryPickList> {
  return axios
    .post<OutboundDeliveryPickList>(
      `commerce-api/site/outbound-deliveries/${id}/allocations/${allocationId}/change`,
      payload,
    )
    .then((r) => r.data);
}

// Sets what a pick counted in pieces weighs
export function weighOutboundDeliveryPick({
  id,
  allocationId,
  quantity,
}: WeighOutboundDeliveryPickVars): Promise<OutboundDeliveryPickList> {
  return axios
    .post<OutboundDeliveryPickList>(`commerce-api/site/outbound-deliveries/${id}/allocations/${allocationId}/weigh`, {
      quantity,
    })
    .then((r) => r.data);
}

// Marks one pick of the delivery checked: by the code scanned off the stock, or by naming the pick
export function verifyOutboundDeliveryPick({
  id,
  ...payload
}: { id: string } & VerifyOutboundDeliveryPickPayload): Promise<OutboundDeliveryPickList> {
  return axios
    .post<OutboundDeliveryPickList>(`commerce-api/site/outbound-deliveries/${id}/allocations/verify`, payload)
    .then((r) => r.data);
}

// Takes back the check of one pick of the delivery
export function unverifyOutboundDeliveryPick({
  id,
  allocationId,
}: {
  id: string;
  allocationId: string;
}): Promise<OutboundDeliveryPickList> {
  return axios
    .post<OutboundDeliveryPickList>(`commerce-api/site/outbound-deliveries/${id}/allocations/${allocationId}/unverify`)
    .then((r) => r.data);
}

// Holds packaging material for the delivery while it is packed; answers with the pick list as it now reads
export function addOutboundDeliveryPackaging({
  id,
  ...payload
}: {
  id: string;
  inventoryItemId: string;
  quantity: number;
}): Promise<OutboundDeliveryPickList> {
  return axios
    .post<OutboundDeliveryPickList>(`commerce-api/site/outbound-deliveries/${id}/packaging`, payload)
    .then((r) => r.data);
}

// Gives up packaging material held for the delivery
export function removeOutboundDeliveryPackaging({
  id,
  allocationId,
}: {
  id: string;
  allocationId: string;
}): Promise<OutboundDeliveryPickList> {
  return axios
    .post<OutboundDeliveryPickList>(`commerce-api/site/outbound-deliveries/${id}/packaging/${allocationId}/remove`)
    .then((r) => r.data);
}

// Opens a new package for the delivery, from a packaging type or in the item's own packaging
export function createOutboundDeliveryPackage({
  id,
  ...payload
}: CreateOutboundDeliveryPackageVars): Promise<CreateResponse<CreatedOutboundDeliveryPackage>> {
  return axios
    .post<CreateResponse<CreatedOutboundDeliveryPackage>>(
      `commerce-api/site/outbound-deliveries/${id}/packages`,
      payload,
    )
    .then((r) => r.data);
}

// Deletes an open, empty package; its material goes back to a storage location or is written off as wasted
export function deleteOutboundDeliveryPackage({
  id,
  packageId,
  restockLocationId,
}: DeleteOutboundDeliveryPackageVars): Promise<SuccessResponse> {
  return axios
    .delete<SuccessResponse>(`commerce-api/site/outbound-deliveries/${id}/packages/${packageId}`, {
      params: restockParams(restockLocationId),
    })
    .then((r) => r.data);
}

// Closes a package with its weight and, where it needs them, its sizes
export function sealOutboundDeliveryPackage({
  id,
  packageId,
  ...payload
}: SealOutboundDeliveryPackageVars): Promise<SuccessResponse> {
  return axios
    .post<SuccessResponse>(`commerce-api/site/outbound-deliveries/${id}/packages/${packageId}/seal`, payload)
    .then((r) => r.data);
}

// Opens a sealed package again, keeping its weight and sizes
export function reopenOutboundDeliveryPackage({
  id,
  packageId,
}: OutboundDeliveryPackageVars): Promise<SuccessResponse> {
  return axios
    .post<SuccessResponse>(`commerce-api/site/outbound-deliveries/${id}/packages/${packageId}/reopen`)
    .then((r) => r.data);
}

// Moves a packed package, and the stock it holds, to another shipping area while it waits for its courier
export function moveOutboundDeliveryPackage({
  id,
  packageId,
  ...payload
}: MoveOutboundDeliveryPackageVars): Promise<SuccessResponse> {
  return axios
    .post<SuccessResponse>(`commerce-api/site/outbound-deliveries/${id}/packages/${packageId}/move`, payload)
    .then((r) => r.data);
}

// Adds packaging material to a package, taking it out of stock
export function addOutboundDeliveryPackageMaterial({
  id,
  packageId,
  ...payload
}: AddOutboundDeliveryPackageMaterialVars): Promise<CreateResponse<CreatedOutboundDeliveryPackageMaterial>> {
  return axios
    .post<CreateResponse<CreatedOutboundDeliveryPackageMaterial>>(
      `commerce-api/site/outbound-deliveries/${id}/packages/${packageId}/materials`,
      payload,
    )
    .then((r) => r.data);
}

// Fetches one page of the delivery's picks that still have stock to pack, in walking order
export function getOutboundDeliveryNotPackedTable(id: string): Promise<OutboundDeliveryNotPackedTableResponse> {
  return axios
    .get<OutboundDeliveryNotPackedTableResponse>(`commerce-api/site/outbound-deliveries/${id}/not-packed/table`)
    .then((r) => r.data);
}

// Fetches one page of the packaging items a package can take, each with its free stock at the site
export function getPackageMaterialCandidatesTable(
  id: string,
  packageId: string,
): Promise<PackageMaterialCandidatesTableResponse> {
  return axios
    .get<PackageMaterialCandidatesTableResponse>(
      `commerce-api/site/outbound-deliveries/${id}/packages/${packageId}/materials/candidates/table`,
    )
    .then((r) => r.data);
}

// Adds several packaging materials to a package in one go, taking them out of stock; all are added or none
export function addOutboundDeliveryPackageMaterials({
  id,
  packageId,
  ...payload
}: AddOutboundDeliveryPackageMaterialsVars): Promise<SuccessResponse> {
  return axios
    .post<SuccessResponse>(`commerce-api/site/outbound-deliveries/${id}/packages/${packageId}/materials/bulk`, payload)
    .then((r) => r.data);
}

// Changes how much of one material a package uses; less puts the difference back at a storage location or wastes it
export function updateOutboundDeliveryPackageMaterial({
  id,
  packageId,
  materialId,
  ...payload
}: UpdateOutboundDeliveryPackageMaterialVars): Promise<SuccessResponse> {
  return axios
    .patch<SuccessResponse>(
      `commerce-api/site/outbound-deliveries/${id}/packages/${packageId}/materials/${materialId}`,
      payload,
    )
    .then((r) => r.data);
}

// Takes one material out of a package; it goes back to a storage location or is written off as wasted
export function removeOutboundDeliveryPackageMaterial({
  id,
  packageId,
  materialId,
  restockLocationId,
}: RemoveOutboundDeliveryPackageMaterialVars): Promise<SuccessResponse> {
  return axios
    .delete<SuccessResponse>(
      `commerce-api/site/outbound-deliveries/${id}/packages/${packageId}/materials/${materialId}`,
      {
        params: restockParams(restockLocationId),
      },
    )
    .then((r) => r.data);
}

// Takes packed stock back out of a package; its pick is no longer verified
export function unpackOutboundDeliveryPackageItem({
  id,
  packageId,
  packageItemId,
}: UnpackOutboundDeliveryPackageItemVars): Promise<SuccessResponse> {
  return axios
    .delete<SuccessResponse>(`commerce-api/site/outbound-deliveries/${id}/packages/${packageId}/items/${packageItemId}`)
    .then((r) => r.data);
}

export function setOutboundDeliveryTransportDocument({
  id,
  ...payload
}: SetOutboundDeliveryTransportDocumentVars): Promise<SuccessResponse> {
  return axios
    .put<SuccessResponse>(`commerce-api/site/outbound-deliveries/${id}/transport-document`, payload)
    .then((r) => r.data);
}

export function getOutboundDeliveryTransportDocument(id: string): Promise<OutboundDeliveryTransportDocument | null> {
  return axios
    .get<OutboundDeliveryTransportDocument | null>(`commerce-api/site/outbound-deliveries/${id}/transport-document`, {
      showSuccessToast: false,
    })
    .then((r) => r.data);
}

export function reverseOutboundDelivery({ id, ...payload }: ReverseOutboundDeliveryVars): Promise<SuccessResponse> {
  return axios
    .post<SuccessResponse>(`commerce-api/site/outbound-deliveries/${id}/reverse`, payload)
    .then((r) => r.data);
}

// The site's couriers, where the parcel is collected from, and the delivery's shipments so far
export function getOutboundDeliveryShipping(id: string): Promise<OutboundDeliveryShipping> {
  return axios
    .get<OutboundDeliveryShipping>(`commerce-api/site/outbound-deliveries/${id}/shipping`, { showSuccessToast: false })
    .then((r) => r.data);
}

// What each of the site's couriers would charge to carry the delivery's sealed packages
export function getOutboundDeliveryShippingEstimates(id: string): Promise<OutboundDeliveryShippingEstimates> {
  return axios
    .get<OutboundDeliveryShippingEstimates>(`commerce-api/site/outbound-deliveries/${id}/shipping/estimates`, {
      showSuccessToast: false,
    })
    .then((r) => r.data);
}

// Books the delivery's sealed packages with the chosen courier, the body that courier's own
export function createOutboundDeliveryShipment({
  id,
  provider,
  data,
}: CreateOutboundDeliveryShipmentVars): Promise<OutboundDeliveryShipment> {
  return axios
    .post<OutboundDeliveryShipment>(`commerce-api/site/outbound-deliveries/${id}/shipments/${provider}`, data, {
      showSuccessToast: false,
    })
    .then((r) => r.data);
}

// Cancels the delivery's parcel at its courier before pickup
export function cancelOutboundDeliveryShipment({
  id,
  shipmentId,
}: {
  id: string;
  shipmentId: string;
}): Promise<OutboundDeliveryShipment> {
  return axios
    .post<OutboundDeliveryShipment>(`commerce-api/site/outbound-deliveries/${id}/shipments/${shipmentId}/cancel`)
    .then((r) => r.data);
}

// Asks the courier where the shipment's packages stand now; its answer can move the delivery along
export function getOutboundDeliveryShipmentTracking(
  id: string,
  shipmentId: string,
): Promise<OutboundDeliveryShipmentTracking> {
  return axios
    .get<OutboundDeliveryShipmentTracking>(
      `commerce-api/site/outbound-deliveries/${id}/shipments/${shipmentId}/tracking`,
    )
    .then((r) => r.data);
}

// Fetches the printable label of each of the shipment's packages, as links from its courier
export function getOutboundDeliveryShipmentLabels({
  id,
  shipmentId,
}: OutboundDeliveryShipmentRef): Promise<OutboundDeliveryShipmentLabels> {
  return axios
    .get<OutboundDeliveryShipmentLabels>(`commerce-api/site/outbound-deliveries/${id}/shipments/${shipmentId}/labels`)
    .then((r) => r.data);
}

// Fetches one package's label as a PDF file, read from its courier through the server
export function getOutboundDeliveryShipmentLabelFile({
  id,
  shipmentId,
  sequence,
}: OutboundDeliveryShipmentLabelFileRef): Promise<Blob> {
  return axios
    .get<Blob>(`commerce-api/site/outbound-deliveries/${id}/shipments/${shipmentId}/labels/${sequence}/file`, {
      responseType: 'blob',
    })
    .then((r) => r.data);
}

// Fetches the labels of several orders as one PDF, read from their couriers through the server. The server asks the
// couriers one order at a time and waits out their rate limits, so a long list can run past the usual timeout
export function getOutboundDeliveryLabelsFile(data: OutboundDeliveryLabelsFileVars): Promise<Blob> {
  return axios
    .post<Blob>('commerce-api/site/outbound-deliveries/labels/file', data, {
      responseType: 'blob',
      timeout: OUTBOUND_DELIVERY_LABELS_FILE_TIMEOUT_MS,
    })
    .then((r) => r.data);
}

// The restock choice as query params: back to a storage location, or written off as wasted when there is none
function restockParams(restockLocationId: string | null): RestockParams {
  return restockLocationId ? { restockLocationId } : { wasted: true };
}
