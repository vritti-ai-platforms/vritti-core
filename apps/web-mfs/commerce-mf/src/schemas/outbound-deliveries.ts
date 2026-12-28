import type { Address } from '@vritti/quantum-ui/address';
import type { CurrencyCode, CurrencyValue } from '@vritti/quantum-ui/currency';
import Decimal from '@vritti/quantum-ui/decimal';
import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z, zodAddressField, zodNumericField } from '@vritti/quantum-ui/zod';

export type OutboundDeliveryShipmentStatus =
  | 'NOT_SHIPPED'
  | 'PICKUP_PENDING'
  | 'IN_TRANSIT'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'DELIVERY_FAILED'
  | 'RETURNING'
  | 'RETURNED'
  | 'LOST'
  | 'CANCELLED';

export type OutboundDeliveryKind = 'SALE' | 'TRANSFER' | 'INTERCOMPANY';
export const OutboundDeliveryKindValues = {
  SALE: 'SALE',
  TRANSFER: 'TRANSFER',
  INTERCOMPANY: 'INTERCOMPANY',
} as const satisfies Record<OutboundDeliveryKind, OutboundDeliveryKind>;

export type OutboundDeliveryStatus = 'WAITING' | 'PACKING' | 'PACKED' | 'READY_FOR_PICKUP' | 'SHIPPED' | 'CANCELLED';
export const OutboundDeliveryStatusValues = {
  WAITING: 'WAITING',
  PACKING: 'PACKING',
  PACKED: 'PACKED',
  READY_FOR_PICKUP: 'READY_FOR_PICKUP',
  SHIPPED: 'SHIPPED',
  CANCELLED: 'CANCELLED',
} as const satisfies Record<OutboundDeliveryStatus, OutboundDeliveryStatus>;

// Where a delivery stands on its way to whoever receives it, read from its status and shipment status together
export type OutboundDeliveryStep =
  | 'WAITING'
  | 'PACKING'
  | 'READY_FOR_PICKUP'
  | 'IN_TRANSIT'
  | 'OUT_FOR_DELIVERY'
  | 'HANDED_OVER'
  | 'DELIVERED'
  | 'RETURNING'
  | 'RETURNED'
  | 'CANCELLED';

// What staff can do to a delivery; the server says which of them a delivery offers
export type OutboundDeliveryAction =
  | 'START_PACKING'
  | 'UNDO_PICK_LIST'
  | 'MARK_PACKED'
  | 'UNDO_PACKING'
  | 'HAND_OVER'
  | 'SEND_OUT_FOR_DELIVERY'
  | 'MARK_DELIVERED'
  | 'MARK_DELIVERY_FAILED'
  | 'RETURN_TO_ORIGIN'
  | 'MARK_RETURN_RECEIVED'
  | 'MARK_LOST';

export interface OutboundDeliveryData {
  id: string;
  deliveryNumber: string;
  kind: OutboundDeliveryKind;
  status: OutboundDeliveryStatus;
  // Null for one nobody ships, handed over at the counter
  shipmentStatus: OutboundDeliveryShipmentStatus | null;
  onHold: boolean;
  holdReason: string | null;
  step: OutboundDeliveryStep;
  availableActions: OutboundDeliveryAction[];
  partyId: string | null;
  // The site of ours it goes to; null on a sale
  receivingSiteId: string | null;
  shipToName: string | null;
  shipToPhone: string | null;
  shipToAddress: Address | null;
  goodsIssuedAt: string | null;
  logisticsShipmentId: string | null;
  reversedAt: string | null;
  transportDocument: { name: string; number: string; date: string } | null;
  createdAt: string;
  updatedAt: string;
}

// One line of a delivery: what it carries for an order line or a PO line
export interface OutboundDeliveryItemData {
  id: string;
  name: string;
  code: string | null;
  quantity: number;
  allocatedQuantity: number;
  fulfilledQuantity: number;
  orderItemId: string | null;
  purchaseOrderItemId: string | null;
  orderId: string | null;
  orderNumber: string | null;
  purchaseOrderId: string | null;
  poNumber: string | null;
}

// The order a sale carries, as its packing and courier screens read it
export interface OutboundDeliverySale {
  orderId: string;
  orderNumber: string;
  channel: string;
  paymentStatus: string | null;
  total: CurrencyValue;
  needsReview: boolean;
}

export interface OutboundDeliveryDetail extends OutboundDeliveryData {
  items: OutboundDeliveryItemData[];
  sale: OutboundDeliverySale | null;
}

export interface OutboundDeliveryRow extends OutboundDeliveryData {
  itemCount: number;
  packageCount: number;
  packedWeightGrams: number | null;
  sourceNumbers: string[];
}
export type OutboundDeliveriesTableResponse = TableResponse<OutboundDeliveryRow>;

export interface OutboundDeliveryCounts {
  waiting: number;
  packing: number;
  readyForPickup: number;
  shipped: number;
}

// The transport document a delivery to another of our sites travels with, as the rule of the place it is sent from asks
export interface OutboundDeliveryTransportDocument {
  documentName: string;
  threshold: CurrencyValue;
  value: CurrencyValue;
  required: boolean;
  number: string | null;
  date: string | null;
}

export const setOutboundDeliveryTransportDocumentSchema = z.object({
  number: z.string({ error: 'Document number is required' }).min(1, 'Document number is required').max(100),
  date: z.string({ error: 'Document date is required' }).min(1, 'Document date is required'),
});
export type SetOutboundDeliveryTransportDocumentFormData = z.infer<typeof setOutboundDeliveryTransportDocumentSchema>;

export interface SetOutboundDeliveryTransportDocumentVars extends SetOutboundDeliveryTransportDocumentFormData {
  id: string;
}

export const reverseOutboundDeliverySchema = z.object({
  returnLocationId: z.uuid('Location is required'),
});
export type ReverseOutboundDeliveryFormData = z.infer<typeof reverseOutboundDeliverySchema>;

export interface ReverseOutboundDeliveryVars extends ReverseOutboundDeliveryFormData {
  id: string;
}

// One place a stock item can be picked from
export interface OutboundDeliveryPickLocation {
  quantId: string;
  locationName: string;
  // The location's full path, e.g. "Main Store › Rack A › Shelf 2"
  locationPath: string | null;
  lotNumber: string | null;
  expiryDate: string | null;
  // On hand less reserved, in the item's stock unit
  availableQuantity: number;
  // The units free to pick here, for an item tracked by serial number; empty otherwise
  serials: { id: string; serialNumber: string }[];
}

// One stock item an order line needs, from its bill of materials
export interface OutboundDeliveryPickComponent {
  inventoryItemId: string;
  name: string;
  sku: string | null;
  // Null when the bill's unit has no conversion to the item's stock unit
  requiredQuantity: number | null;
  uomSymbol: string | null;
  // Grams per stock unit
  weight: number | null;
  locations: OutboundDeliveryPickLocation[];
}

// One pick of an order: stock set aside for it at one place. Once packed, the place is where the stock waits to go
export interface OutboundDeliveryPick {
  allocationId: string;
  inventoryItemId: string;
  name: string;
  sku: string | null;
  // In the item's stock unit
  quantity: number;
  uomSymbol: string | null;
  // What its pieces weigh, in the item's stock unit; null when not counted in pieces
  weighedQuantity: number | null;
  weighedUomSymbol: string | null;
  quantId: string;
  locationName: string;
  locationPath: string | null;
  lotNumber: string | null;
  expiryDate: string | null;
  // The exact unit to pick, for an item tracked by serial number
  serialId: string | null;
  serialNumber: string | null;
  // Null while the stock is still on the shelf, held for the order
  packedAt: string | null;
  // Null until the stock has left the store and is taken out of stock
  issuedAt: string | null;
  // When whoever packs checked the picked stock against this pick; null until then
  verifiedAt: string | null;
  packedQuantity: number;
  zoneName: string | null;
  zoneSortOrder: number | null;
  locationSortOrder: number;
}

export interface OutboundDeliveryPickLine {
  itemId: string;
  name: string;
  code: string | null;
  quantity: number;
  // How many of the ordered quantity have stock set aside
  allocatedQuantity: number;
  // Where to pick the line's stock from
  picks: OutboundDeliveryPick[];
  // Empty when the line's variant has no bill of materials
  components: OutboundDeliveryPickComponent[];
}

// Packaging material held for the order, with the other places its item can be taken from
export interface OutboundDeliveryPackaging extends OutboundDeliveryPick {
  locations: OutboundDeliveryPickLocation[];
}

export interface OutboundDeliveryPackageItem {
  id: string;
  allocationId: string;
  deliveryItemId: string;
  name: string;
  sku: string | null;
  lotNumber: string | null;
  serialNumber: string | null;
  quantity: number;
  uomSymbol: string | null;
  // What its pieces weigh, in the item's stock unit; null when not counted in pieces
  weighedQuantity: number | null;
  weighedUomSymbol: string | null;
}

export interface OutboundDeliveryPackageMaterial {
  id: string;
  inventoryItemId: string;
  name: string;
  sku: string | null;
  quantity: number;
  uomSymbol: string | null;
  decimals: number;
  fromType: boolean;
  sourceLocationId: string | null;
  sourceLocationName: string | null;
}

export interface OutboundDeliveryPackage {
  id: string;
  sequence: number;
  label: string;
  packagingTypeId: string | null;
  packagingTypeName: string | null;
  length: number | null;
  width: number | null;
  height: number | null;
  weightGrams: number | null;
  volumetricWeightGrams: number | null;
  chargedWeightGrams: number | null;
  sealedAt: string | null;
  // The shipping area the package waits in for its courier, set at Complete Packing
  shippingLocationId: string | null;
  shippingLocationName: string | null;
  items: OutboundDeliveryPackageItem[];
  materials: OutboundDeliveryPackageMaterial[];
}

export interface OutboundDeliveryPickList {
  deliveryId: string;
  lines: OutboundDeliveryPickLine[];
  // The packaging material the order goes out in, added by whoever packs
  packaging: OutboundDeliveryPackaging[];
  packages: OutboundDeliveryPackage[];
}
// The other stock a pick can move to. `target` names a quant, with the unit after a colon for a serial-tracked item
// What becomes of stock an order gives up: back on the shelf, or written off as damaged
export const PICK_OUTCOME_OPTIONS = [
  { value: 'AVAILABLE', label: 'Back to available' },
  { value: 'DAMAGED', label: 'Damaged' },
];
const pickOutcomeSchema = z.enum(['AVAILABLE', 'DAMAGED']);
const pickNoteSchema = z.string().trim().max(500, 'Keep the note under 500 characters');

export const changeOutboundDeliveryPickSchema = z.object({
  target: z.string().min(1, 'Choose where to pick from'),
  // What becomes of the stock picked before
  outcome: pickOutcomeSchema,
  note: pickNoteSchema,
});

export type ChangeOutboundDeliveryPickFormData = z.infer<typeof changeOutboundDeliveryPickSchema>;

export interface ChangeOutboundDeliveryPickPayload {
  quantId: string;
  serialId?: string;
  damaged?: boolean;
  note?: string;
}

export function toChangeOutboundDeliveryPickPayload(
  data: ChangeOutboundDeliveryPickFormData,
): ChangeOutboundDeliveryPickPayload {
  const [quantId, serialId] = data.target.split(':');
  return {
    quantId,
    ...(serialId && { serialId }),
    ...(data.outcome === 'DAMAGED' && { damaged: true, ...(data.note && { note: data.note }) }),
  };
}

export const weighOutboundDeliveryPickSchema = z.object({
  quantity: zodNumericField({
    required: 'Weight is required',
    positive: true,
    positiveMessage: 'Weight must be more than 0',
    decimals: 3,
  }),
});
export type WeighOutboundDeliveryPickFormValues = z.input<typeof weighOutboundDeliveryPickSchema>;
export type WeighOutboundDeliveryPickFormData = z.output<typeof weighOutboundDeliveryPickSchema>;

export interface WeighOutboundDeliveryPickVars {
  id: string;
  allocationId: string;
  quantity: number;
}

export type ShippingAreaMode = 'ONE' | 'EACH';

export const SHIPPING_AREA_MODE_OPTIONS: { value: ShippingAreaMode; label: string }[] = [
  { value: 'ONE', label: 'All in one shipping area' },
  { value: 'EACH', label: 'Each package in its own area' },
];

export interface OutboundDeliveryPackageLocation {
  packageId: string;
  shippingLocationId: string;
}

// The end of an order's packing. Each unverified pick goes back to stock unless it is marked damaged; an order that
// is shipped names the shipping location it waits in for its courier, one for all its packages or one per package
export const completeOutboundDeliveryPackingSchema = z
  .object({
    shipped: z.boolean(),
    areaMode: z.enum(['ONE', 'EACH']),
    shippingLocationId: z.string(),
    packageLocations: z.array(z.object({ packageId: z.string(), shippingLocationId: z.string() })),
    picks: z.array(z.object({ allocationId: z.string(), outcome: pickOutcomeSchema, note: pickNoteSchema })),
  })
  .superRefine((data, ctx) => {
    if (!data.shipped) return;
    if (data.areaMode === 'ONE') {
      if (data.shippingLocationId === '') {
        ctx.addIssue({ code: 'custom', path: ['shippingLocationId'], message: 'Choose a shipping location' });
      }
      return;
    }
    data.packageLocations.forEach((row, index) => {
      if (row.shippingLocationId === '') {
        ctx.addIssue({
          code: 'custom',
          path: ['packageLocations', index, 'shippingLocationId'],
          message: 'Choose a shipping location',
        });
      }
    });
  });

export type CompleteOutboundDeliveryPackingFormData = z.infer<typeof completeOutboundDeliveryPackingSchema>;

export interface DamagedOutboundDeliveryPick {
  allocationId: string;
  note?: string;
}

export function toDamagedOutboundDeliveryPicks(
  data: CompleteOutboundDeliveryPackingFormData,
): DamagedOutboundDeliveryPick[] {
  return data.picks
    .filter((pick) => pick.outcome === 'DAMAGED')
    .map((pick) => ({ allocationId: pick.allocationId, ...(pick.note && { note: pick.note }) }));
}

// The picks still on the shelf that whoever packs has not checked, each with the order line it belongs to
export function unverifiedOutboundDeliveryPicks(
  lines: OutboundDeliveryPickLine[],
): { line: OutboundDeliveryPickLine; pick: OutboundDeliveryPick }[] {
  return lines.flatMap((line) =>
    line.picks.filter((pick) => !pick.packedAt && !pick.issuedAt && !pick.verifiedAt).map((pick) => ({ line, pick })),
  );
}

// The serial number typed off a unit, for a store that packs without a scanner
export const verifyOutboundDeliveryPickSchema = z.object({
  code: z.string().trim().min(1, 'Enter the serial number').max(100),
});

export type VerifyOutboundDeliveryPickFormData = z.infer<typeof verifyOutboundDeliveryPickSchema>;

// A pick is verified by the code read off its stock, or by naming it
export interface VerifyOutboundDeliveryPickPayload {
  code?: string;
  allocationId?: string;
  packageId?: string;
  quantity?: number;
}

export interface CreateOutboundDeliveryPackagePayload {
  packagingTypeId?: string | null;
}

export interface CreateOutboundDeliveryPackageVars extends CreateOutboundDeliveryPackagePayload {
  id: string;
}

export interface OutboundDeliveryPackageVars {
  id: string;
  packageId: string;
}

export interface SealOutboundDeliveryPackagePayload {
  weightGrams: number;
  length?: number;
  width?: number;
  height?: number;
}

export interface SealOutboundDeliveryPackageVars
  extends OutboundDeliveryPackageVars,
    SealOutboundDeliveryPackagePayload {}

export interface DeleteOutboundDeliveryPackagePayload {
  restockLocationId: string | null;
}

export interface DeleteOutboundDeliveryPackageVars
  extends OutboundDeliveryPackageVars,
    DeleteOutboundDeliveryPackagePayload {}

export interface AddOutboundDeliveryPackageMaterialPayload {
  inventoryItemId: string;
  quantity: number;
}

export interface AddOutboundDeliveryPackageMaterialVars
  extends OutboundDeliveryPackageVars,
    AddOutboundDeliveryPackageMaterialPayload {}

export interface PackageMaterialCandidateRow {
  inventoryItemId: string;
  name: string;
  sku: string | null;
  uomSymbol: string | null;
  decimals: number;
  freeStock: number;
  inPackage: number;
}

export type PackageMaterialCandidatesTableResponse = TableResponse<PackageMaterialCandidateRow>;

export interface OutboundDeliveryNotPackedRow {
  allocationId: string;
  deliveryItemId: string;
  lineName: string;
  inventoryItemId: string;
  name: string;
  sku: string | null;
  uomSymbol: string | null;
  // What its pieces weigh, in the item's stock unit; null when not counted in pieces
  weighedQuantity: number | null;
  weighedUomSymbol: string | null;
  locationName: string;
  locationPath: string | null;
  zoneName: string | null;
  lotNumber: string | null;
  serialId: string | null;
  serialNumber: string | null;
  // In the item's stock unit
  quantity: number;
  packedQuantity: number;
  leftQuantity: number;
}

export type OutboundDeliveryNotPackedTableResponse = TableResponse<OutboundDeliveryNotPackedRow>;

export interface AddOutboundDeliveryPackageMaterialsPayload {
  items: AddOutboundDeliveryPackageMaterialPayload[];
}

export interface AddOutboundDeliveryPackageMaterialsVars
  extends OutboundDeliveryPackageVars,
    AddOutboundDeliveryPackageMaterialsPayload {}

export interface OutboundDeliveryPackageMaterialVars extends OutboundDeliveryPackageVars {
  materialId: string;
}

export interface UpdateOutboundDeliveryPackageMaterialPayload {
  quantity: number;
  restockLocationId?: string | null;
}

export interface UpdateOutboundDeliveryPackageMaterialVars
  extends OutboundDeliveryPackageMaterialVars,
    UpdateOutboundDeliveryPackageMaterialPayload {}

export interface RemoveOutboundDeliveryPackageMaterialPayload {
  restockLocationId: string | null;
}

export interface RemoveOutboundDeliveryPackageMaterialVars
  extends OutboundDeliveryPackageMaterialVars,
    RemoveOutboundDeliveryPackageMaterialPayload {}

export type RestockParams = { restockLocationId: string } | { wasted: true };

export interface MaterialReturn {
  materialId: string;
  restockLocationId: string | null;
}

export interface UnpackOutboundDeliveryPackageItemVars extends OutboundDeliveryPackageVars {
  packageItemId: string;
}

export interface MoveOutboundDeliveryPackagePayload {
  shippingLocationId: string;
}

export interface MoveOutboundDeliveryPackageVars
  extends OutboundDeliveryPackageVars,
    MoveOutboundDeliveryPackagePayload {}

// A packed package moved to another shipping area while it waits for its courier
export const moveOutboundDeliveryPackageSchema = z.object({
  packageId: z.string().min(1, 'Choose a package'),
  shippingLocationId: z.string().min(1, 'Choose a shipping location'),
});

export type MoveOutboundDeliveryPackageFormData = z.infer<typeof moveOutboundDeliveryPackageSchema>;

export interface CreatedOutboundDeliveryPackage {
  id: string;
  label: string;
}

export interface CreatedOutboundDeliveryPackageMaterial {
  id: string;
}

// The picks of the order still on the shelf, and how many of them whoever packs has checked
export function outboundDeliveryPickProgress(lines: OutboundDeliveryPickLine[]): { total: number; verified: number } {
  const held = lines.flatMap((line) => line.picks);
  return { total: held.length, verified: held.filter((pick) => pick.verifiedAt).length };
}

// How much of a pick is still to go into a package, in the item's stock unit
export function outboundDeliveryPickLeft(pick: OutboundDeliveryPick): number {
  return Decimal.max(0, new Decimal(pick.quantity).minus(pick.packedQuantity)).toNumber();
}

// The picks still on the shelf that are not wholly in a package, each with the order line it belongs to
export function unpackedOutboundDeliveryPicks(
  lines: OutboundDeliveryPickLine[],
): { line: OutboundDeliveryPickLine; pick: OutboundDeliveryPick }[] {
  return lines.flatMap((line) =>
    line.picks
      .filter((pick) => !pick.packedAt && !pick.issuedAt && outboundDeliveryPickLeft(pick) > 0)
      .map((pick) => ({ line, pick })),
  );
}

// How much of the order's held stock is packed into packages, against all of it
export function outboundDeliveryPackingProgress(lines: OutboundDeliveryPickLine[]): { total: number; packed: number } {
  const held = lines.flatMap((line) => line.picks);
  return {
    total: held.reduce((sum, pick) => sum.plus(pick.quantity), new Decimal(0)).toNumber(),
    packed: held.reduce((sum, pick) => sum.plus(pick.packedQuantity), new Decimal(0)).toNumber(),
  };
}

export const PackingInValues = {
  PACKAGING_TYPE: 'PACKAGING_TYPE',
  OWN_PACKAGING: 'OWN_PACKAGING',
} as const;

export type PackingIn = (typeof PackingInValues)[keyof typeof PackingInValues];

export const PACKING_IN_OPTIONS = [
  {
    value: PackingInValues.PACKAGING_TYPE,
    label: 'Packaging type',
    description: 'A box, envelope or other packaging set up under Packaging Types.',
  },
  {
    value: PackingInValues.OWN_PACKAGING,
    label: "Item's own packaging",
    description: 'Ships in its retail packaging, with no material taken. Enter the size when sealing.',
  },
];

// A new package is packed in one packaging type, or in the item's own packaging
export const newOutboundDeliveryPackageSchema = z
  .object({
    packingIn: z.enum([PackingInValues.PACKAGING_TYPE, PackingInValues.OWN_PACKAGING]),
    packagingTypeId: z.uuid().optional(),
  })
  .refine((data) => data.packingIn === PackingInValues.OWN_PACKAGING || !!data.packagingTypeId, {
    message: 'Packaging type is required',
    path: ['packagingTypeId'],
  });

export type NewOutboundDeliveryPackageFormData = z.infer<typeof newOutboundDeliveryPackageSchema>;

// The new package as the API takes it: no packaging type for the item's own packaging
export function toCreateOutboundDeliveryPackagePayload(
  data: NewOutboundDeliveryPackageFormData,
): CreateOutboundDeliveryPackagePayload {
  return {
    packagingTypeId: data.packingIn === PackingInValues.OWN_PACKAGING ? null : (data.packagingTypeId ?? null),
  };
}

const SIZE_FIELDS = [
  ['length', 'Length'],
  ['width', 'Width'],
  ['height', 'Height'],
] as const;

const packageSizeField = (label: string) =>
  zodNumericField({ nullable: true, positive: true, positiveMessage: `${label} must be more than 0` });

// A package is sealed at its weight in kg and its size in cm: a typed package needs its size, an item in its own
// packaging gives all three sizes or none
export const sealOutboundDeliveryPackageSchema = z
  .object({
    typed: z.boolean(),
    length: packageSizeField('Length'),
    width: packageSizeField('Width'),
    height: packageSizeField('Height'),
    weightGrams: zodNumericField({
      required: 'Weight is required',
      positive: true,
      positiveMessage: 'Weight must be more than 0',
      integer: true,
      integerMessage: 'Weight must be in whole grams',
      max: 1_000_000,
      maxMessage: 'Weight must be at most 1,000,000 g',
    }),
  })
  .superRefine((data, ctx) => {
    const given = SIZE_FIELDS.filter(([field]) => data[field] !== null).length;
    if (!data.typed && given === 0) return;
    for (const [field, label] of SIZE_FIELDS) {
      if (data[field] !== null) continue;
      ctx.addIssue({
        code: 'custom',
        path: [field],
        message: data.typed ? `${label} is required` : 'Enter all three sizes, or none',
      });
    }
  });

export type SealOutboundDeliveryPackageFormData = z.infer<typeof sealOutboundDeliveryPackageSchema>;

// The seal as the API takes it: the weight in whole grams, the size only when all three are given
export function toSealOutboundDeliveryPackagePayload(
  data: SealOutboundDeliveryPackageFormData,
): SealOutboundDeliveryPackagePayload {
  const { length, width, height } = data;
  return {
    weightGrams: data.weightGrams,
    ...(length !== null && width !== null && height !== null ? { length, width, height } : {}),
  };
}

// The volumetric weight of a package in grams: length × width × height in cm divided by 5000 gives kg, rounded up
export function volumetricWeightGrams(length: number | null, width: number | null, height: number | null) {
  if (!length || !width || !height) return null;
  return new Decimal(length).times(width).times(height).div(5).ceil().toNumber();
}

export const addOutboundDeliveryPackageMaterialSchema = z.object({
  inventoryItemId: z.uuid('Choose a packaging item'),
  quantity: zodNumericField({
    required: 'Quantity is required',
    positive: true,
    positiveMessage: 'Quantity must be more than 0',
  }),
});

export type AddOutboundDeliveryPackageMaterialFormData = z.infer<typeof addOutboundDeliveryPackageMaterialSchema>;

// What becomes of packaging material taken back out of a package: back on a storage shelf, or written off as wasted
export const MATERIAL_RETURN_OPTIONS = [
  { value: 'RESTOCK', label: 'Put back in stock' },
  { value: 'WASTED', label: 'Wasted' },
];

const materialReturnFields = {
  outcome: z.enum(['RESTOCK', 'WASTED']),
  restockLocationId: z.uuid().nullable().optional(),
};

const needsRestockLocation = (data: { outcome: 'RESTOCK' | 'WASTED'; restockLocationId?: string | null }) =>
  data.outcome === 'WASTED' || !!data.restockLocationId;

const RESTOCK_LOCATION_ISSUE = { path: ['restockLocationId'], message: 'Choose the storage location it goes back to' };

export const restockMaterialSchema = z
  .object(materialReturnFields)
  .refine(needsRestockLocation, RESTOCK_LOCATION_ISSUE);

export type RestockMaterialFormData = z.infer<typeof restockMaterialSchema>;

// The restock choice as the API takes it: a storage location, or null for material written off as wasted
export function toRestockLocationId(data: RestockMaterialFormData): string | null {
  return data.outcome === 'WASTED' ? null : (data.restockLocationId ?? null);
}

// The restock form starting at the storage location the material came from
export function restockMaterialDefaults(sourceLocationId: string | null): RestockMaterialFormData {
  return { outcome: 'RESTOCK', ...(sourceLocationId && { restockLocationId: sourceLocationId }) };
}

const materialReturnRows = z.array(
  z.object({ materialId: z.string(), ...materialReturnFields }).refine(needsRestockLocation, RESTOCK_LOCATION_ISSUE),
);

// Cancelling an order with package material says, for each material, where it goes
export const cancelOrderSchema = z.object({ materials: materialReturnRows });

export type CancelOrderFormData = z.infer<typeof cancelOrderSchema>;

export const undoOutboundDeliveryPickListSchema = z.object({ materials: materialReturnRows });

export type UndoOutboundDeliveryPickListFormData = z.infer<typeof undoOutboundDeliveryPickListSchema>;

export interface UndoOutboundDeliveryPickListPayload {
  materialReturns?: MaterialReturn[];
}

export interface UndoOutboundDeliveryPickListVars extends UndoOutboundDeliveryPickListPayload {
  id: string;
}

export const UndoPackingStockValues = {
  KEEP: 'KEEP',
  MOVE: 'MOVE',
} as const;

export type UndoPackingStock = (typeof UndoPackingStockValues)[keyof typeof UndoPackingStockValues];

export const UNDO_PACKING_STOCK_OPTIONS = [
  {
    value: UndoPackingStockValues.KEEP,
    label: 'Keep in the shipping area',
    description: 'The packed stock stays where it waits now, held for the order.',
  },
  {
    value: UndoPackingStockValues.MOVE,
    label: 'Move to a location',
    description: 'The packed stock moves to a storage location at this site and stays held for the order.',
  },
];

export const undoOutboundDeliveryPackingSchema = z
  .object({
    stock: z.enum([UndoPackingStockValues.KEEP, UndoPackingStockValues.MOVE]),
    locationId: z.uuid().nullable().optional(),
    clearShippingArea: z.boolean(),
  })
  .refine((data) => data.stock === UndoPackingStockValues.KEEP || !!data.locationId, {
    path: ['locationId'],
    message: 'Choose the storage location the packed stock moves to',
  });

export type UndoOutboundDeliveryPackingFormData = z.infer<typeof undoOutboundDeliveryPackingSchema>;

export interface UndoOutboundDeliveryPackingPayload {
  stock: UndoPackingStock;
  locationId?: string;
  clearShippingArea?: boolean;
}

export interface UndoOutboundDeliveryPackingVars extends UndoOutboundDeliveryPackingPayload {
  id: string;
}

// Builds the reopen as the API takes it: a location and the shipping area choice only for packed stock that moves
export function toUndoOutboundDeliveryPackingPayload(
  data: UndoOutboundDeliveryPackingFormData,
): UndoOutboundDeliveryPackingPayload {
  if (data.stock === UndoPackingStockValues.KEEP) return { stock: data.stock };
  return {
    stock: data.stock,
    ...(data.locationId && { locationId: data.locationId }),
    clearShippingArea: data.clearShippingArea,
  };
}

export function toMaterialReturns(data: CancelOrderFormData | UndoOutboundDeliveryPickListFormData): MaterialReturn[] {
  return data.materials.map((material) => ({
    materialId: material.materialId,
    restockLocationId: toRestockLocationId(material),
  }));
}

// Every place a line's pick can be taken from: where the line's bill of materials finds that stock item
export function outboundDeliveryPickLocations(
  line: OutboundDeliveryPickLine,
  pick: OutboundDeliveryPick,
): OutboundDeliveryPickLocation[] {
  return line.components.find((component) => component.inventoryItemId === pick.inventoryItemId)?.locations ?? [];
}

// Where else a pick's stock can come from, of the places its item is stored: other units of a serial-tracked item,
// or for any other item the locations with enough free stock for the whole pick
export function outboundDeliveryPickTargets(
  locations: OutboundDeliveryPickLocation[],
  pick: OutboundDeliveryPick,
): { value: string; location: OutboundDeliveryPickLocation; serialNumber: string | null }[] {
  if (pick.serialId) {
    return locations.flatMap((location) =>
      location.serials.map((serial) => ({
        value: `${location.quantId}:${serial.id}`,
        location,
        serialNumber: serial.serialNumber,
      })),
    );
  }
  return locations
    .filter((location) => location.quantId !== pick.quantId && location.availableQuantity >= pick.quantity)
    .map((location) => ({ value: location.quantId, location, serialNumber: null }));
}

// The courier's side of the order's shipment status: the same words, less the order's own Not shipped
export type ShipmentStatus =
  | 'PICKUP_PENDING'
  | 'IN_TRANSIT'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'DELIVERY_FAILED'
  | 'RETURNING'
  | 'RETURNED'
  | 'CANCELLED'
  | 'LOST';

// Who hands over or receives a parcel, and where
export interface ShipmentAddress {
  name: string;
  phone: string;
  address: Address;
}

export interface ShipmentEvent {
  id: string;
  status: ShipmentStatus;
  providerStatus: string;
  providerStatusText: string | null;
  remarks: string | null;
  location: string | null;
  occurredAt: string;
  packageSequence: number | null;
}

export interface ShipmentPackage {
  id: string;
  packageId: string;
  sequence: number;
  awbNumber: string | null;
  weightGrams: number;
  lengthCm: number | null;
  widthCm: number | null;
  heightCm: number | null;
  chargedWeightGrams: number;
  status: ShipmentStatus;
  statusAt: string | null;
}

export interface OutboundDeliveryShipment {
  id: string;
  accountId: string;
  providerCode: string;
  mode: 'TEST' | 'LIVE';
  status: ShipmentStatus;
  awbNumber: string | null;
  clientOrderId: string | null;
  paymentMode: 'PREPAID' | 'COD';
  // Minor units
  codAmount: string;
  weightGrams: number;
  pickupAddress: ShipmentAddress;
  deliveryAddress: ShipmentAddress;
  labelUrl: string | null;
  trackingUrl: string | null;
  // What the courier said when the parcel was booked, e.g. about its pickup request
  remarks: string | null;
  expectedDeliveryAt: string | null;
  charge: CurrencyValue | null;
  chargeTax: CurrencyValue | null;
  bookedAt: string | null;
  pickedUpAt: string | null;
  deliveredAt: string | null;
  cancelledAt: string | null;
  lastCourierUpdateAt: string | null;
  createdAt: string;
  // Oldest first
  events: ShipmentEvent[];
  packages: ShipmentPackage[];
}

export interface OutboundDeliveryCourierOption {
  accountId: string;
  providerCode: string;
  label: string;
  mode: 'TEST' | 'LIVE';
  // The courier's logos as uploaded to the provider catalog in Vritti Cloud; null when none is on file
  logoLightUrl: string | null;
  logoDarkUrl: string | null;
}

export interface OutboundDeliveryShipping {
  couriers: OutboundDeliveryCourierOption[];
  // The site, once its address is complete
  pickupAddress: ShipmentAddress | null;
  // What the site's address still lacks, e.g. ['postal code']
  pickupMissing: string[];
  // Newest first
  shipments: OutboundDeliveryShipment[];
}

export type CourierPricingBasis = 'PER_PACKAGE' | 'TOTAL_WEIGHT';

export interface OutboundDeliveryCourierEstimateLine {
  packageId: string | null;
  sequence: number | null;
  chargedWeightGrams: number;
  amount: number | null;
}

// One courier's price for carrying the order's packages: a price, or why there is none
export interface OutboundDeliveryCourierEstimate {
  accountId: string;
  status: 'ESTIMATED' | 'NOT_SERVICEABLE' | 'UNAVAILABLE';
  // The charge with its tax, in minor units
  amount: number | null;
  taxAmount: number | null;
  currencyCode: CurrencyCode;
  pricingBasis: CourierPricingBasis;
  volumetricDivisor: number;
  packageCount: number;
  chargedWeightGrams: number;
  bookingKind: 'SINGLE' | 'MULTI_PACKAGE';
  bookable: boolean;
  notBookableReason: string | null;
  lines: OutboundDeliveryCourierEstimateLine[];
}

export interface OutboundDeliveryEstimatePackage {
  id: string;
  sequence: number;
  weightGrams: number;
  lengthCm: number | null;
  widthCm: number | null;
  heightCm: number | null;
}

export interface OutboundDeliveryShippingEstimates {
  // The site's postal code and the order's shipment postal code; null while one is missing, and then nothing is priced
  pickupPostalCode: string | null;
  deliveryPostalCode: string | null;
  paymentMode: 'COD' | 'PREPAID';
  packages: OutboundDeliveryEstimatePackage[];
  unsealedCount: number;
  estimates: OutboundDeliveryCourierEstimate[];
}

export interface OutboundDeliveryShipmentTrackingPackage {
  packageId: string | null;
  sequence: number;
  awbNumber: string | null;
  status: ShipmentStatus;
  events: ShipmentEvent[];
}

export interface OutboundDeliveryShipmentTracking {
  shipmentId: string;
  live: boolean;
  checkedAt: string;
  status: ShipmentStatus;
  expectedDeliveryAt: string | null;
  pickedUpAt: string | null;
  deliveredAt: string | null;
  lastCourierUpdateAt: string | null;
  packages: OutboundDeliveryShipmentTrackingPackage[];
}

export interface OutboundDeliveryShipmentLabel {
  packageId: string | null;
  sequence: number;
  awbNumber: string;
  url: string;
}

export interface OutboundDeliveryShipmentRef {
  id: string;
  shipmentId: string;
}

export interface OutboundDeliveryShipmentLabelFileRef extends OutboundDeliveryShipmentRef {
  sequence: number;
}

// The deliveries whose labels print together, in this order
export interface OutboundDeliveryLabelsFileVars {
  deliveryIds: string[];
}

export interface OutboundDeliveryShipmentLabels {
  labels: OutboundDeliveryShipmentLabel[];
}

// A shipment that was called off leaves the order free to book again
export function isLiveShipment(shipment: OutboundDeliveryShipment): boolean {
  return shipment.status !== 'CANCELLED';
}

export const ShipmentProviderValues = {
  SHADOWFAX: 'shadowfax',
  DELHIVERY: 'delhivery',
} as const;

export const ShipmentPickupTypeValues = {
  SELLER: 'SELLER',
  WAREHOUSE: 'WAREHOUSE',
} as const;
export type ShipmentPickupType = (typeof ShipmentPickupTypeValues)[keyof typeof ShipmentPickupTypeValues];

export const ShipmentReturnTypeValues = {
  SELLER: 'SELLER',
  ORIGIN: 'ORIGIN',
} as const;
export type ShipmentReturnType = (typeof ShipmentReturnTypeValues)[keyof typeof ShipmentReturnTypeValues];

export const SHIPMENT_PICKUP_TYPE_OPTIONS = [
  {
    value: ShipmentPickupTypeValues.SELLER,
    label: 'Seller',
    description: 'A rider collects the parcel from the store',
  },
  {
    value: ShipmentPickupTypeValues.WAREHOUSE,
    label: 'Warehouse',
    description: 'The parcel is handed over at a warehouse',
  },
];

export const SHIPMENT_RETURN_TYPE_OPTIONS = [
  {
    value: ShipmentReturnTypeValues.SELLER,
    label: 'Seller',
    description: 'An undelivered parcel comes back to the pickup address',
  },
  {
    value: ShipmentReturnTypeValues.ORIGIN,
    label: 'Origin',
    description: 'An undelivered parcel goes back to your warehouse',
  },
];

// The parts of an address a courier needs beyond those its country requires
const COURIER_PARTS = ['city', 'region', 'postalCode'] as const;

// True when the delivery has no address a courier can use, or no phone, so the booking asks for them
export function needsDeliveryAddress(delivery: Pick<OutboundDeliveryDetail, 'shipToAddress' | 'shipToPhone'>): boolean {
  const address = delivery.shipToAddress;
  return !address || COURIER_PARTS.some((part) => !address[part]) || !delivery.shipToPhone;
}

// The phone and address a courier delivers to, asked only when the order has none a courier can use
function courierDeliveryAddressSchema(askAddress: boolean) {
  if (!askAddress) return z.undefined();
  return z
    .object({ phone: z.string().trim().min(1, 'Phone is required'), address: zodAddressField() })
    .superRefine((data, ctx) => {
      for (const part of COURIER_PARTS) {
        if (!data.address[part])
          ctx.addIssue({ code: 'custom', path: ['address', part], message: 'Required by the courier' });
      }
    });
}

// What Shadowfax is booked with beyond the packages: who hands the parcel over and where an undelivered one goes back
export function buildShadowfaxShipmentSchema(askAddress: boolean) {
  return z.object({
    pickupType: z.enum(ShipmentPickupTypeValues, 'Choose a pickup type'),
    returnType: z.enum(ShipmentReturnTypeValues, 'Choose a return type'),
    deliveryAddress: courierDeliveryAddressSchema(askAddress),
  });
}

export type ShadowfaxShipmentFormValues = z.input<ReturnType<typeof buildShadowfaxShipmentSchema>>;
export type ShadowfaxShipmentFormData = z.output<ReturnType<typeof buildShadowfaxShipmentSchema>>;

// What Delhivery is booked with beyond the packages: when it should collect, and an email for a site it does not know yet
export function buildDelhiveryShipmentSchema(askAddress: boolean) {
  return z.object({
    pickupAt: z
      .string()
      .nullable()
      .transform((value, ctx) => {
        if (value && !Number.isNaN(Date.parse(value))) return value;
        ctx.addIssue({ code: 'custom', message: 'Pickup date and time are required' });
        return z.NEVER;
      }),
    pickupEmail: z.union([z.literal(''), z.email('Enter a valid email')]),
    deliveryAddress: courierDeliveryAddressSchema(askAddress),
  });
}

export type DelhiveryShipmentFormValues = z.input<ReturnType<typeof buildDelhiveryShipmentSchema>>;
export type DelhiveryShipmentFormData = z.output<ReturnType<typeof buildDelhiveryShipmentSchema>>;

interface OrderShipmentPayload {
  accountId: string;
  deliveryAddress?: { phone: string; address: Address };
}

export interface ShadowfaxShipmentPayload extends OrderShipmentPayload {
  pickupType: ShipmentPickupType;
  returnType: ShipmentReturnType;
}

export interface DelhiveryShipmentPayload extends OrderShipmentPayload {
  pickupDate: string;
  pickupTime: string;
  pickupEmail?: string;
}

export type CreateOutboundDeliveryShipmentVars = { id: string } & (
  | { provider: typeof ShipmentProviderValues.SHADOWFAX; data: ShadowfaxShipmentPayload }
  | { provider: typeof ShipmentProviderValues.DELHIVERY; data: DelhiveryShipmentPayload }
);

// Reads a moment as the day and time on the site's clock, which the couriers take a pickup in; the browser's clock when
// the workspace has no timezone
function siteClock(instant: string, timeZone: string | null): { pickupDate: string; pickupTime: string } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    ...(timeZone ? { timeZone } : {}),
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(instant));
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((entry) => entry.type === type)?.value;
  return {
    pickupDate: `${part('year')}-${part('month')}-${part('day')}`,
    pickupTime: `${part('hour')}:${part('minute')}`,
  };
}

// The Shadowfax booking form as the API takes it; a warehouse pickup always returns to the origin
export function toShadowfaxShipmentPayload(
  accountId: string,
  data: ShadowfaxShipmentFormData,
): ShadowfaxShipmentPayload {
  return {
    accountId,
    ...(data.deliveryAddress ? { deliveryAddress: data.deliveryAddress } : {}),
    pickupType: data.pickupType,
    returnType:
      data.pickupType === ShipmentPickupTypeValues.WAREHOUSE ? ShipmentReturnTypeValues.ORIGIN : data.returnType,
  };
}

// The Delhivery booking form as the API takes it, the pickup moment read on the site's clock
export function toDelhiveryShipmentPayload(
  accountId: string,
  data: DelhiveryShipmentFormData,
  timeZone: string | null,
): DelhiveryShipmentPayload {
  return {
    accountId,
    ...(data.deliveryAddress ? { deliveryAddress: data.deliveryAddress } : {}),
    ...siteClock(data.pickupAt, timeZone),
    ...(data.pickupEmail ? { pickupEmail: data.pickupEmail } : {}),
  };
}
