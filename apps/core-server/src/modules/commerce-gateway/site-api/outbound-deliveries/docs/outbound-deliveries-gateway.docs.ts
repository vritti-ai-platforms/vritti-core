import { AddDeliveryPackageMaterialDto } from '@commerce/outbound-deliveries/dto/request/add-delivery-package-material.dto';
import { AddDeliveryPackageMaterialsDto } from '@commerce/outbound-deliveries/dto/request/add-delivery-package-materials.dto';
import { CreateDelhiveryShipmentDto } from '@commerce/outbound-deliveries/dto/request/create-delhivery-shipment.dto';
import { CreateDeliveryPackageDto } from '@commerce/outbound-deliveries/dto/request/create-delivery-package.dto';
import { OUTBOUND_DELIVERY_SHIPMENT_DTOS } from '@commerce/outbound-deliveries/dto/request/create-provider-shipment.dto';
import { CreateShadowfaxShipmentDto } from '@commerce/outbound-deliveries/dto/request/create-shadowfax-shipment.dto';
import { MoveDeliveryPackageDto } from '@commerce/outbound-deliveries/dto/request/move-delivery-package.dto';
import { PrintOutboundDeliveryLabelsDto } from '@commerce/outbound-deliveries/dto/request/print-outbound-delivery-labels.dto';
import { SealDeliveryPackageDto } from '@commerce/outbound-deliveries/dto/request/seal-delivery-package.dto';
import { UndoOutboundDeliveryPackingDto } from '@commerce/outbound-deliveries/dto/request/undo-outbound-delivery-packing.dto';
import { UndoOutboundDeliveryPickListDto } from '@commerce/outbound-deliveries/dto/request/undo-outbound-delivery-pick-list.dto';
import { UpdateDeliveryPackageMaterialDto } from '@commerce/outbound-deliveries/dto/request/update-delivery-package-material.dto';
import { CreatedDeliveryPackageMaterialResponseDto } from '@commerce/outbound-deliveries/dto/response/created-delivery-package-material-response.dto';
import { CreatedDeliveryPackageResponseDto } from '@commerce/outbound-deliveries/dto/response/created-delivery-package-response.dto';
import { OutboundDeliveryNotPackedTableResponseDto } from '@commerce/outbound-deliveries/dto/response/outbound-delivery-not-packed-table-response.dto';
import {
  OutboundDeliveryCountsResponseDto,
  OutboundDeliveryDetailResponseDto,
  OutboundDeliveryTableResponseDto,
} from '@commerce/outbound-deliveries/dto/response/outbound-delivery-response.dto';
import {
  OutboundDeliveryShipmentLabelsResponseDto,
  OutboundDeliveryShipmentTrackingResponseDto,
} from '@commerce/outbound-deliveries/dto/response/outbound-delivery-shipment-tracking-response.dto';
import { OutboundDeliveryShipmentResponseDto } from '@commerce/outbound-deliveries/dto/response/outbound-delivery-shipping-response.dto';
import { PackageMaterialCandidateTableResponseDto } from '@commerce/outbound-deliveries/dto/response/package-material-candidate-table-response.dto';
import { applyDecorators } from '@nestjs/common';
import {
  ApiBody,
  ApiExtraModels,
  ApiOperation,
  ApiParam,
  ApiProduces,
  ApiResponse,
  getSchemaPath,
} from '@nestjs/swagger';
import { SuccessResponseDto } from '@vritti/api-sdk/responses';

const ID = { name: 'id', description: 'Delivery ID' };
const PACKAGE_ID = { name: 'packageId', description: 'Package ID' };
const MATERIAL_ID = { name: 'materialId', description: 'Package material ID' };
const PACKAGE_ITEM_ID = { name: 'packageItemId', description: 'Package item ID' };
const SHIPMENT_ID = { name: 'shipmentId', description: 'Shipment ID' };
const SHIPMENT_NOT_FOUND = { status: 404, description: 'Delivery not found, or the shipment is not one of its own.' };
const NOT_FOUND = { status: 404, description: 'Delivery or package not found.' };

export function ApiCreateDeliveryPackage() {
  return applyDecorators(
    ApiOperation({
      summary: 'Open a package for an outbound delivery',
      description:
        'From a packaging type the package takes its size and takes each of its materials out of stock; without one it starts empty, for an item that goes in its own packaging.',
    }),
    ApiParam(ID),
    ApiBody({ type: CreateDeliveryPackageDto }),
    ApiResponse({ status: 201, description: 'Package created.', type: CreatedDeliveryPackageResponseDto }),
    ApiResponse({ status: 400, description: 'The order is not being packed, or the packaging type is inactive.' }),
    ApiResponse({ status: 404, description: 'Order or packaging type not found.' }),
    ApiResponse({ status: 409, description: 'Not enough stock of one of the packaging type’s materials.' }),
  );
}

export function ApiDeleteDeliveryPackage() {
  return applyDecorators(
    ApiOperation({
      summary: 'Delete a package of an outbound delivery',
      description:
        'Only an open package holding no items. Its material goes back into stock at the storage location in restockLocationId, or is written off as wasted with wasted=true; send exactly one.',
    }),
    ApiParam(ID),
    ApiParam(PACKAGE_ID),
    ApiResponse({ status: 200, description: 'Package deleted.', type: SuccessResponseDto }),
    ApiResponse({
      status: 400,
      description:
        'Neither or both of restockLocationId and wasted were sent, the outbound delivery is not being packed, the package is sealed or holds items, or the location is not a storage location at the site.',
    }),
    ApiResponse(NOT_FOUND),
  );
}

export function ApiSealDeliveryPackage() {
  return applyDecorators(
    ApiOperation({
      summary: 'Seal a package of an outbound delivery',
      description:
        'Records its weight and size. The package must hold at least one item; one of a packaging type needs all three sizes, one in its own packaging all three or none.',
    }),
    ApiParam(ID),
    ApiParam(PACKAGE_ID),
    ApiBody({ type: SealDeliveryPackageDto }),
    ApiResponse({ status: 200, description: 'Package sealed.', type: SuccessResponseDto }),
    ApiResponse({
      status: 400,
      description: 'The order is not being packed, or the package cannot be sealed as given.',
    }),
    ApiResponse(NOT_FOUND),
  );
}

export function ApiReopenDeliveryPackage() {
  return applyDecorators(
    ApiOperation({
      summary: 'Reopen a sealed package of an outbound delivery',
      description: 'Its weight and size are kept.',
    }),
    ApiParam(ID),
    ApiParam(PACKAGE_ID),
    ApiResponse({ status: 200, description: 'Package reopened.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'The order is not being packed, or the package is not sealed.' }),
    ApiResponse(NOT_FOUND),
  );
}

export function ApiMoveDeliveryPackage() {
  return applyDecorators(
    ApiOperation({
      summary: 'Move a package of an outbound delivery to another shipping location',
      description:
        'Only once the outbound delivery is packed and before the courier picks it up. The stock packed in it moves with it; its material stays as it is.',
    }),
    ApiParam(ID),
    ApiParam(PACKAGE_ID),
    ApiBody({ type: MoveDeliveryPackageDto }),
    ApiResponse({ status: 200, description: 'Package moved.', type: SuccessResponseDto }),
    ApiResponse({
      status: 400,
      description:
        'The order is cancelled, not packed or already picked up, the location is not an active shipping location, or the package is already there.',
    }),
    ApiResponse(NOT_FOUND),
  );
}

export function ApiUndoOutboundDeliveryPickList() {
  return applyDecorators(
    ApiOperation({
      summary: 'Undo the pick list of an outbound delivery',
      description:
        'Takes the outbound delivery back to unfulfilled. Its packages are deleted: each package material goes back to the storage location its return names, is written off as wasted when that is null, or goes back to where it came from when not listed. All the stock set aside for the outbound delivery is freed.',
    }),
    ApiParam(ID),
    ApiBody({ type: UndoOutboundDeliveryPickListDto }),
    ApiResponse({ status: 200, description: 'Pick list undone.', type: SuccessResponseDto }),
    ApiResponse({
      status: 400,
      description:
        'A material return is malformed, or names a location that is not a storage location at the outbound delivery’s site (`Not A Storage Location`).',
    }),
    ApiResponse({
      status: 404,
      description: 'Delivery not found, or a material named for return is not in the outbound delivery’s packages.',
    }),
    ApiResponse({ status: 409, description: 'The order is on hold, or does not stand where this undo starts.' }),
  );
}

export function ApiUndoOutboundDeliveryPacking() {
  return applyDecorators(
    ApiOperation({
      summary: 'Undo the packing of an outbound delivery',
      description:
        'Reopens packing before the courier picks the outbound delivery up: the outbound delivery goes back to packing in progress and its shipment back to not shipped. The packed stock stays in the shipping area (KEEP) or moves to the storage location in locationId (MOVE); with MOVE, clearShippingArea=true also clears the packages’ shipping area.',
    }),
    ApiParam(ID),
    ApiBody({ type: UndoOutboundDeliveryPackingDto }),
    ApiResponse({ status: 200, description: 'Packing reopened.', type: SuccessResponseDto }),
    ApiResponse({
      status: 400,
      description:
        'Stock is MOVE and locationId is missing (`Location Needed`) or not a storage location at the outbound delivery’s site (`Not A Storage Location`).',
    }),
    ApiResponse({ status: 404, description: 'Delivery not found.' }),
    ApiResponse({ status: 409, description: 'The order is on hold, or does not stand where this undo starts.' }),
  );
}

export function ApiAddDeliveryPackageMaterial() {
  return applyDecorators(
    ApiOperation({
      summary: 'Add packaging material to a package',
      description: 'Takes a packaging item out of stock into an open package, adding to the material already there.',
    }),
    ApiParam(ID),
    ApiParam(PACKAGE_ID),
    ApiBody({ type: AddDeliveryPackageMaterialDto }),
    ApiResponse({ status: 201, description: 'Material added.', type: CreatedDeliveryPackageMaterialResponseDto }),
    ApiResponse({
      status: 400,
      description: 'The order is not being packed, the package is sealed, or the item is not packaging.',
    }),
    ApiResponse(NOT_FOUND),
    ApiResponse({ status: 409, description: 'Not enough stock of the item.' }),
  );
}

export function ApiAddDeliveryPackageMaterials() {
  return applyDecorators(
    ApiOperation({
      summary: 'Add many packaging materials to a package',
      description:
        'Takes each picked packaging item out of stock into an open package in one go, adding to the material already there (at most 50, each item once). Refused whole when any item cannot be added — each named in `errors` as `items.<index>.quantity` or `items.<index>.inventoryItemId`.',
    }),
    ApiParam(ID),
    ApiParam(PACKAGE_ID),
    ApiBody({ type: AddDeliveryPackageMaterialsDto }),
    ApiResponse({ status: 200, description: 'Materials added.', type: SuccessResponseDto }),
    ApiResponse({
      status: 400,
      description:
        'No items, more than 50, an item sent twice or a malformed quantity; or the outbound delivery is not being packed, the package is sealed, an item is not packaging, or a quantity is fractional where the unit is whole.',
    }),
    ApiResponse(NOT_FOUND),
    ApiResponse({ status: 409, description: 'Not enough free stock of one or more items; nothing was added.' }),
  );
}

export function ApiGetPackageMaterialCandidatesTable() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get the packaging materials to add to a package',
      description:
        'Returns one page of the organization’s packaging items that are not serial-tracked — each with its free stock at the outbound delivery’s site and how much of it the package already holds — searched and sorted by the saved table state.',
    }),
    ApiParam(ID),
    ApiParam(PACKAGE_ID),
    ApiResponse({ status: 200, description: 'Candidates retrieved.', type: PackageMaterialCandidateTableResponseDto }),
    ApiResponse(NOT_FOUND),
  );
}

export function ApiGetOutboundDeliveryNotPackedTable() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get the picks of an outbound delivery still to pack',
      description:
        'Returns one page of the outbound delivery’s picks that still have units to pack — each with where it is stored and how much of it is packed and left — in walking order unless the saved table state searches or sorts them.',
    }),
    ApiParam(ID),
    ApiResponse({ status: 200, description: 'Picks retrieved.', type: OutboundDeliveryNotPackedTableResponseDto }),
    ApiResponse({ status: 404, description: 'Delivery not found.' }),
  );
}

export function ApiUpdateDeliveryPackageMaterial() {
  return applyDecorators(
    ApiOperation({
      summary: 'Change how much material a package uses',
      description:
        'More takes more out of stock; less puts the difference back at the given storage location, or writes it off as wasted when the location is null.',
    }),
    ApiParam(ID),
    ApiParam(PACKAGE_ID),
    ApiParam(MATERIAL_ID),
    ApiBody({ type: UpdateDeliveryPackageMaterialDto }),
    ApiResponse({ status: 200, description: 'Material quantity updated.', type: SuccessResponseDto }),
    ApiResponse({
      status: 400,
      description:
        'The order is not being packed, the package is sealed, or the location is missing or not a storage location at the site.',
    }),
    ApiResponse({ status: 404, description: 'Order, package or material not found.' }),
    ApiResponse({ status: 409, description: 'Not enough stock of the item.' }),
  );
}

export function ApiRemoveDeliveryPackageMaterial() {
  return applyDecorators(
    ApiOperation({
      summary: 'Remove packaging material from a package',
      description:
        'All of it goes back into stock at the storage location in restockLocationId, or is written off as wasted with wasted=true; send exactly one.',
    }),
    ApiParam(ID),
    ApiParam(PACKAGE_ID),
    ApiParam(MATERIAL_ID),
    ApiResponse({ status: 200, description: 'Material removed.', type: SuccessResponseDto }),
    ApiResponse({
      status: 400,
      description:
        'Neither or both of restockLocationId and wasted were sent, the outbound delivery is not being packed, the package is sealed, or the location is not a storage location at the site.',
    }),
    ApiResponse({ status: 404, description: 'Order, package or material not found.' }),
  );
}

export function ApiUnpackDeliveryPackageItem() {
  return applyDecorators(
    ApiOperation({
      summary: 'Take packed stock out of a package',
      description: 'The pick it came from is no longer verified.',
    }),
    ApiParam(ID),
    ApiParam(PACKAGE_ID),
    ApiParam(PACKAGE_ITEM_ID),
    ApiResponse({ status: 200, description: 'Item taken out of the package.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'The order is not being packed, or the package is sealed.' }),
    ApiResponse({ status: 404, description: 'Order, package or package item not found.' }),
  );
}

export function ApiGetShipmentTracking() {
  return applyDecorators(
    ApiOperation({
      summary: 'Track a shipment of an outbound delivery at its courier',
      description:
        'Asks the courier where each package stands, records what it says so the outbound delivery follows, and returns its history per package. When the courier cannot be reached, `live` is false and no package has events. `lastCourierUpdateAt` is when the courier last sent us an update of its own.',
    }),
    ApiParam(ID),
    ApiParam(SHIPMENT_ID),
    ApiResponse({ status: 200, description: 'Tracking retrieved.', type: OutboundDeliveryShipmentTrackingResponseDto }),
    ApiResponse(SHIPMENT_NOT_FOUND),
  );
}

export function ApiCreateShipment() {
  return applyDecorators(
    ApiOperation({
      summary: "Book an outbound delivery's sealed packages with a courier",
      description:
        "Books the pickup with the courier named in the path. The body is that courier's own: Shadowfax takes the pickup and return types, Delhivery the pickup date, time and contact email.",
    }),
    ApiParam(ID),
    ApiParam({
      name: 'provider',
      description: 'The courier to book with',
      enum: Object.keys(OUTBOUND_DELIVERY_SHIPMENT_DTOS),
    }),
    ApiExtraModels(CreateShadowfaxShipmentDto, CreateDelhiveryShipmentDto),
    ApiBody({
      schema: {
        oneOf: [
          { $ref: getSchemaPath(CreateShadowfaxShipmentDto) },
          { $ref: getSchemaPath(CreateDelhiveryShipmentDto) },
        ],
      },
    }),
    ApiResponse({ status: 201, description: 'Pickup booked.', type: OutboundDeliveryShipmentResponseDto }),
    ApiResponse({
      status: 400,
      description:
        'The body does not fit the courier, the account is not enabled for the site or belongs to another courier, or the courier refused the booking.',
    }),
    ApiResponse({ status: 404, description: 'Delivery not found.' }),
    ApiResponse({
      status: 409,
      description: 'The order is not packed, is on hold, has unsealed packages, or already has a live shipment.',
    }),
  );
}

export function ApiGetShipmentLabels() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get the labels of a shipment of an outbound delivery',
      description: 'Returns a link to the printable label of each package, by sequence, read from the courier.',
    }),
    ApiParam(ID),
    ApiParam(SHIPMENT_ID),
    ApiResponse({ status: 200, description: 'Labels retrieved.', type: OutboundDeliveryShipmentLabelsResponseDto }),
    ApiResponse({ status: 400, description: 'The courier has no labels for the shipment (`Labels Unavailable`).' }),
    ApiResponse(SHIPMENT_NOT_FOUND),
  );
}

export function ApiGetShipmentLabelFile() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get the label file of one package of a shipment',
      description: "Returns the package's printable label as a PDF, read from the courier.",
    }),
    ApiParam(ID),
    ApiParam(SHIPMENT_ID),
    ApiParam({ name: 'sequence', description: "The package's number within the shipment", example: 1 }),
    ApiProduces('application/pdf'),
    ApiResponse({ status: 200, description: 'Label file retrieved.' }),
    ApiResponse({ status: 400, description: 'The courier has no label for the package (`Labels Unavailable`).' }),
    ApiResponse(SHIPMENT_NOT_FOUND),
  );
}

export function ApiGetOutboundDeliveryLabelsFile() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get the labels of several outbound deliveries as one file',
      description:
        "Returns one PDF with the label of every package of each outbound delivery's booked shipment, one page per label at the size the courier made it, in the outbound delivery the deliverys were given. A label the courier ran onto a second page is shrunk 5% to fit on one.",
    }),
    ApiBody({ type: PrintOutboundDeliveryLabelsDto }),
    ApiProduces('application/pdf'),
    ApiResponse({ status: 200, description: 'Labels file retrieved.' }),
    ApiResponse({
      status: 400,
      description:
        'An order has no booked courier, or its courier gave no label; the detail names those deliveries (`Labels Unavailable`).',
    }),
  );
}

export function ApiFindOutboundDelivery() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get an outbound delivery',
      description: 'The outbound delivery with its lines, each naming the order line or PO line it carries.',
    }),
    ApiParam(ID),
    ApiResponse({ status: 200, type: OutboundDeliveryDetailResponseDto }),
    ApiResponse({ status: 404, description: 'Delivery not found.' }),
  );
}

export function ApiGetOutboundDeliveryTable() {
  return applyDecorators(
    ApiOperation({
      summary: "List the site's outbound deliveries",
      description: "One page of the deliveries the site sends, in the user's saved view, newest first unless sorted.",
    }),
    ApiResponse({ status: 200, type: OutboundDeliveryTableResponseDto }),
  );
}

export function ApiFindOutboundDeliveryCounts() {
  return applyDecorators(
    ApiOperation({
      summary: "Count the site's outbound deliveries per tab",
      description: 'How many deliveries are waiting, being packed, ready for pickup and shipped.',
    }),
    ApiResponse({ status: 200, type: OutboundDeliveryCountsResponseDto }),
  );
}
