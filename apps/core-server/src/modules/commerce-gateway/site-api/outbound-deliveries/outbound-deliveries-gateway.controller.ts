import { AddDeliveryPackageMaterialDto } from '@commerce/outbound-deliveries/dto/request/add-delivery-package-material.dto';
import { AddDeliveryPackageMaterialsDto } from '@commerce/outbound-deliveries/dto/request/add-delivery-package-materials.dto';
import { AddOutboundDeliveryPackagingDto } from '@commerce/outbound-deliveries/dto/request/add-outbound-delivery-packaging.dto';
import { ChangeDeliveryAllocationDto } from '@commerce/outbound-deliveries/dto/request/change-delivery-allocation.dto';
import { CreateDeliveryPackageDto } from '@commerce/outbound-deliveries/dto/request/create-delivery-package.dto';
import {
  type CreateProviderShipmentDto,
  OUTBOUND_DELIVERY_SHIPMENT_DTOS,
} from '@commerce/outbound-deliveries/dto/request/create-provider-shipment.dto';
import { MoveDeliveryPackageDto } from '@commerce/outbound-deliveries/dto/request/move-delivery-package.dto';
import { PrintOutboundDeliveryLabelsDto } from '@commerce/outbound-deliveries/dto/request/print-outbound-delivery-labels.dto';
import { RestockQueryDto } from '@commerce/outbound-deliveries/dto/request/restock-query.dto';
import { ReverseOutboundDeliveryDto } from '@commerce/outbound-deliveries/dto/request/reverse-outbound-delivery.dto';
import { SealDeliveryPackageDto } from '@commerce/outbound-deliveries/dto/request/seal-delivery-package.dto';
import { SetOutboundDeliveryTransportDocumentDto } from '@commerce/outbound-deliveries/dto/request/set-outbound-delivery-transport-document.dto';
import { UndoOutboundDeliveryPackingDto } from '@commerce/outbound-deliveries/dto/request/undo-outbound-delivery-packing.dto';
import { UndoOutboundDeliveryPickListDto } from '@commerce/outbound-deliveries/dto/request/undo-outbound-delivery-pick-list.dto';
import { UpdateDeliveryPackageMaterialDto } from '@commerce/outbound-deliveries/dto/request/update-delivery-package-material.dto';
import { UpdateOutboundDeliveryShipmentStatusDto } from '@commerce/outbound-deliveries/dto/request/update-outbound-delivery-shipment-status.dto';
import { UpdateOutboundDeliveryStatusDto } from '@commerce/outbound-deliveries/dto/request/update-outbound-delivery-status.dto';
import { VerifyDeliveryAllocationDto } from '@commerce/outbound-deliveries/dto/request/verify-delivery-allocation.dto';
import { WeighDeliveryAllocationDto } from '@commerce/outbound-deliveries/dto/request/weigh-delivery-allocation.dto';
import type { CreatedDeliveryPackageMaterialResponseDto } from '@commerce/outbound-deliveries/dto/response/created-delivery-package-material-response.dto';
import type { CreatedDeliveryPackageResponseDto } from '@commerce/outbound-deliveries/dto/response/created-delivery-package-response.dto';
import type { OutboundDeliveryNotPackedTableResponseDto } from '@commerce/outbound-deliveries/dto/response/outbound-delivery-not-packed-table-response.dto';
import type { OutboundDeliveryPickListResponseDto } from '@commerce/outbound-deliveries/dto/response/outbound-delivery-pick-list-response.dto';
import type {
  OutboundDeliveryCountsResponseDto,
  OutboundDeliveryDetailResponseDto,
  OutboundDeliveryResponseDto,
  OutboundDeliveryTableResponseDto,
} from '@commerce/outbound-deliveries/dto/response/outbound-delivery-response.dto';
import type {
  OutboundDeliveryShipmentLabelsResponseDto,
  OutboundDeliveryShipmentTrackingResponseDto,
} from '@commerce/outbound-deliveries/dto/response/outbound-delivery-shipment-tracking-response.dto';
import type {
  OutboundDeliveryShipmentResponseDto,
  OutboundDeliveryShippingEstimatesResponseDto,
  OutboundDeliveryShippingResponseDto,
} from '@commerce/outbound-deliveries/dto/response/outbound-delivery-shipping-response.dto';
import type { OutboundDeliveryTransportDocumentResponseDto } from '@commerce/outbound-deliveries/dto/response/outbound-delivery-transport-document-response.dto';
import type { PackageMaterialCandidateTableResponseDto } from '@commerce/outbound-deliveries/dto/response/package-material-candidate-table-response.dto';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Logger,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
  Res,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthType, Require, UserId } from '@vritti/api-sdk/auth';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { SITE_OUTBOUND_DELIVERIES } from '@vritti/commerce-permissions/outbound-deliveries';
import type { FastifyReply } from 'fastify';
import { DiscriminatedParamBody } from '@/common/decorators/discriminated-param-body.decorator';
import { SessionTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import { SiteId } from '@/security/decorators';
import {
  ApiAddDeliveryPackageMaterial,
  ApiAddDeliveryPackageMaterials,
  ApiCreateDeliveryPackage,
  ApiCreateShipment,
  ApiDeleteDeliveryPackage,
  ApiFindOutboundDelivery,
  ApiFindOutboundDeliveryCounts,
  ApiGetOutboundDeliveryLabelsFile,
  ApiGetOutboundDeliveryNotPackedTable,
  ApiGetOutboundDeliveryTable,
  ApiGetPackageMaterialCandidatesTable,
  ApiGetShipmentLabelFile,
  ApiGetShipmentLabels,
  ApiGetShipmentTracking,
  ApiMoveDeliveryPackage,
  ApiRemoveDeliveryPackageMaterial,
  ApiReopenDeliveryPackage,
  ApiSealDeliveryPackage,
  ApiUndoOutboundDeliveryPacking,
  ApiUndoOutboundDeliveryPickList,
  ApiUnpackDeliveryPackageItem,
  ApiUpdateDeliveryPackageMaterial,
} from './docs/outbound-deliveries-gateway.docs';
import { OutboundDeliveriesGatewayService } from './services/outbound-deliveries-gateway.service';
import { OutboundDeliveryShipmentsGatewayService } from './services/outbound-delivery-shipments-gateway.service';

@ApiTags('Commerce - Outbound Deliveries')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(SITE_OUTBOUND_DELIVERIES.featureCode)
@Controller('site/outbound-deliveries')
export class OutboundDeliveriesGatewayController {
  private readonly logger = new Logger(OutboundDeliveriesGatewayController.name);

  constructor(
    private readonly service: OutboundDeliveriesGatewayService,
    private readonly shipmentsService: OutboundDeliveryShipmentsGatewayService,
  ) {}

  // Opens a package for the delivery, from a packaging type or empty
  @Post(':id/packages')
  @RequirePermission(SITE_OUTBOUND_DELIVERIES.packages.add)
  @HttpCode(HttpStatus.CREATED)
  @ApiCreateDeliveryPackage()
  createPackage(
    @Param('id') id: string,
    @Body() dto: CreateDeliveryPackageDto,
  ): Promise<CreateResponseDto<CreatedDeliveryPackageResponseDto>> {
    this.logger.log(`POST /commerce-api/site/outbound-deliveries/${id}/packages`);
    return this.service.createPackage(id, dto);
  }

  // Holds packaging material for a package of the delivery
  @Post(':id/packages/:packageId/materials')
  @RequirePermission(SITE_OUTBOUND_DELIVERIES.packages.add)
  @HttpCode(HttpStatus.CREATED)
  @ApiAddDeliveryPackageMaterial()
  addPackageMaterial(
    @Param('id') id: string,
    @Param('packageId') packageId: string,
    @Body() dto: AddDeliveryPackageMaterialDto,
  ): Promise<CreateResponseDto<CreatedDeliveryPackageMaterialResponseDto>> {
    this.logger.log(`POST /commerce-api/site/outbound-deliveries/${id}/packages/${packageId}/materials`);
    return this.service.addPackageMaterial(id, packageId, dto);
  }

  // Puts several packaging materials into a package of the delivery in one go
  @Post(':id/packages/:packageId/materials/bulk')
  @RequirePermission(SITE_OUTBOUND_DELIVERIES.packages.add)
  @HttpCode(HttpStatus.OK)
  @ApiAddDeliveryPackageMaterials()
  addPackageMaterials(
    @Param('id') id: string,
    @Param('packageId') packageId: string,
    @Body() dto: AddDeliveryPackageMaterialsDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/site/outbound-deliveries/${id}/packages/${packageId}/materials/bulk`);
    return this.service.addPackageMaterials(id, packageId, dto);
  }

  // Updates the status of an order
  @Post(':id/status')
  @RequirePermission(SITE_OUTBOUND_DELIVERIES.edit)
  @HttpCode(HttpStatus.OK)
  updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateOutboundDeliveryStatusDto,
    @SiteId() siteId: string,
  ): Promise<OutboundDeliveryResponseDto> {
    return this.service.updateStatus(id, dto, siteId);
  }

  // Moves the delivery's shipment to its next shipment status; the order follows it
  @Post(':id/shipment-status')
  @RequirePermission(SITE_OUTBOUND_DELIVERIES.edit)
  @HttpCode(HttpStatus.OK)
  updateShipmentStatus(
    @Param('id') id: string,
    @Body() dto: UpdateOutboundDeliveryShipmentStatusDto,
    @SiteId() siteId: string,
  ): Promise<OutboundDeliveryResponseDto> {
    return this.service.updateShipmentStatus(id, dto, siteId);
  }

  // Records the transport document a B2B order's next delivery travels with
  @Put(':id/transport-document')
  @RequirePermission(SITE_OUTBOUND_DELIVERIES.edit)
  setTransportDocument(
    @Param('id') id: string,
    @Body() dto: SetOutboundDeliveryTransportDocumentDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PUT /commerce-api/site/outbound-deliveries/${id}/transport-document`);
    return this.service.setTransportDocument(id, dto);
  }

  // Takes a delivery to another of our sites back after it left, while that site has not started receiving it
  @Post(':id/reverse')
  @RequirePermission(SITE_OUTBOUND_DELIVERIES.takeBack)
  @HttpCode(HttpStatus.OK)
  reverse(@Param('id') id: string, @Body() dto: ReverseOutboundDeliveryDto): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/site/outbound-deliveries/${id}/reverse`);
    return this.service.reverse(id, dto);
  }

  // Changes how much of a material a package of the delivery uses
  @Patch(':id/packages/:packageId/materials/:materialId')
  @RequirePermission(SITE_OUTBOUND_DELIVERIES.packages.edit)
  @ApiUpdateDeliveryPackageMaterial()
  updatePackageMaterial(
    @Param('id') id: string,
    @Param('packageId') packageId: string,
    @Param('materialId') materialId: string,
    @Body() dto: UpdateDeliveryPackageMaterialDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/site/outbound-deliveries/${id}/packages/${packageId}/materials/${materialId}`);
    return this.service.updatePackageMaterial(id, packageId, materialId, dto);
  }

  // Takes the order back to unfulfilled, deleting its packages and freeing the stock set aside for it
  @Post(':id/undo/pick-list')
  @RequirePermission(SITE_OUTBOUND_DELIVERIES.undoPickList)
  @HttpCode(HttpStatus.OK)
  @ApiUndoOutboundDeliveryPickList()
  undoPickList(@Param('id') id: string, @Body() dto: UndoOutboundDeliveryPickListDto): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/site/outbound-deliveries/${id}/undo/pick-list`);
    return this.service.undoPickList(id, dto);
  }

  // Reopens the packing of an order before pickup, keeping its packed stock in the shipping area or moving it to storage
  @Post(':id/undo/packing')
  @RequirePermission(SITE_OUTBOUND_DELIVERIES.undoPacking)
  @HttpCode(HttpStatus.OK)
  @ApiUndoOutboundDeliveryPacking()
  undoPacking(@Param('id') id: string, @Body() dto: UndoOutboundDeliveryPackingDto): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/site/outbound-deliveries/${id}/undo/packing`);
    return this.service.undoPacking(id, dto);
  }

  // Moves one pick of the delivery to other stock of the same item, before it is packed
  @Post(':id/allocations/:allocationId/change')
  @RequirePermission(SITE_OUTBOUND_DELIVERIES.edit)
  @HttpCode(HttpStatus.OK)
  changeAllocation(
    @Param('id') id: string,
    @Param('allocationId') allocationId: string,
    @Body() dto: ChangeDeliveryAllocationDto,
  ): Promise<OutboundDeliveryPickListResponseDto> {
    return this.service.changeAllocation(id, allocationId, dto);
  }

  // Sets what a pick counted in pieces weighs, before it is packed
  @Post(':id/allocations/:allocationId/weigh')
  @RequirePermission(SITE_OUTBOUND_DELIVERIES.edit)
  @HttpCode(HttpStatus.OK)
  weighAllocation(
    @Param('id') id: string,
    @Param('allocationId') allocationId: string,
    @Body() dto: WeighDeliveryAllocationDto,
  ): Promise<OutboundDeliveryPickListResponseDto> {
    this.logger.log(`POST /commerce-api/site/outbound-deliveries/${id}/allocations/${allocationId}/weigh`);
    return this.service.weighAllocation(id, allocationId, dto);
  }

  // Marks one pick of the delivery checked while packing: by the code scanned off the stock, or by naming the pick
  @Post(':id/allocations/verify')
  @RequirePermission(SITE_OUTBOUND_DELIVERIES.edit)
  @HttpCode(HttpStatus.OK)
  verifyAllocation(
    @Param('id') id: string,
    @Body() dto: VerifyDeliveryAllocationDto,
  ): Promise<OutboundDeliveryPickListResponseDto> {
    return this.service.verifyAllocation(id, dto);
  }

  // Takes back the check of one pick of the delivery
  @Post(':id/allocations/:allocationId/unverify')
  @RequirePermission(SITE_OUTBOUND_DELIVERIES.edit)
  @HttpCode(HttpStatus.OK)
  unverifyAllocation(
    @Param('id') id: string,
    @Param('allocationId') allocationId: string,
  ): Promise<OutboundDeliveryPickListResponseDto> {
    return this.service.unverifyAllocation(id, allocationId);
  }

  // Holds packaging material for the delivery while it is packed
  @Post(':id/packaging')
  @RequirePermission(SITE_OUTBOUND_DELIVERIES.edit)
  @HttpCode(HttpStatus.OK)
  addPackaging(
    @Param('id') id: string,
    @Body() dto: AddOutboundDeliveryPackagingDto,
  ): Promise<OutboundDeliveryPickListResponseDto> {
    return this.service.addPackaging(id, dto);
  }

  // Gives up packaging material held for the delivery
  @Post(':id/packaging/:allocationId/remove')
  @RequirePermission(SITE_OUTBOUND_DELIVERIES.edit)
  @HttpCode(HttpStatus.OK)
  removePackaging(
    @Param('id') id: string,
    @Param('allocationId') allocationId: string,
  ): Promise<OutboundDeliveryPickListResponseDto> {
    return this.service.removePackaging(id, allocationId);
  }

  // Seals a package of the delivery at its weight and size
  @Post(':id/packages/:packageId/seal')
  @RequirePermission(SITE_OUTBOUND_DELIVERIES.packages.edit)
  @HttpCode(HttpStatus.OK)
  @ApiSealDeliveryPackage()
  sealPackage(
    @Param('id') id: string,
    @Param('packageId') packageId: string,
    @Body() dto: SealDeliveryPackageDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/site/outbound-deliveries/${id}/packages/${packageId}/seal`);
    return this.service.sealPackage(id, packageId, dto);
  }

  // Opens a sealed package of the delivery again
  @Post(':id/packages/:packageId/reopen')
  @RequirePermission(SITE_OUTBOUND_DELIVERIES.packages.edit)
  @HttpCode(HttpStatus.OK)
  @ApiReopenDeliveryPackage()
  reopenPackage(@Param('id') id: string, @Param('packageId') packageId: string): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/site/outbound-deliveries/${id}/packages/${packageId}/reopen`);
    return this.service.reopenPackage(id, packageId);
  }

  // Moves a packed package of the delivery, and its stock, to another shipping location before pickup
  @Post(':id/packages/:packageId/move')
  @RequirePermission(SITE_OUTBOUND_DELIVERIES.packages.edit)
  @HttpCode(HttpStatus.OK)
  @ApiMoveDeliveryPackage()
  movePackage(
    @Param('id') id: string,
    @Param('packageId') packageId: string,
    @Body() dto: MoveDeliveryPackageDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/site/outbound-deliveries/${id}/packages/${packageId}/move`);
    return this.service.movePackage(id, packageId, dto);
  }

  // Books the delivery's sealed packages with the courier named in the path, the body checked against that courier's DTO
  @Post(':id/shipments/:provider')
  @RequirePermission(SITE_OUTBOUND_DELIVERIES.pickup.book)
  @HttpCode(HttpStatus.CREATED)
  @ApiCreateShipment()
  createShipment(
    @Param('id') id: string,
    @SiteId() siteId: string,
    @DiscriminatedParamBody('provider', OUTBOUND_DELIVERY_SHIPMENT_DTOS) dto: CreateProviderShipmentDto,
  ): Promise<OutboundDeliveryShipmentResponseDto> {
    this.logger.log(`POST /commerce-api/site/outbound-deliveries/${id}/shipments/${dto.provider}`);
    return this.shipmentsService.createShipment(id, siteId, dto);
  }

  // Cancels the delivery's parcel at its courier before pickup
  @Post(':id/shipments/:shipmentId/cancel')
  @RequirePermission(SITE_OUTBOUND_DELIVERIES.pickup.cancel)
  @HttpCode(HttpStatus.OK)
  cancelShipment(
    @Param('id') id: string,
    @Param('shipmentId') shipmentId: string,
  ): Promise<OutboundDeliveryShipmentResponseDto> {
    return this.shipmentsService.cancelShipment(id, shipmentId);
  }

  // What each of the site's couriers would charge to carry the delivery's sealed packages
  @Get(':id/shipping/estimates')
  @RequirePermission(SITE_OUTBOUND_DELIVERIES.view)
  getShippingEstimates(
    @Param('id') id: string,
    @SiteId() siteId: string,
  ): Promise<OutboundDeliveryShippingEstimatesResponseDto> {
    return this.shipmentsService.getShippingEstimates(id, siteId);
  }

  // The site's couriers, its pickup address and the delivery's shipments, for booking a courier
  @Get(':id/shipping')
  @RequirePermission(SITE_OUTBOUND_DELIVERIES.view)
  getShipping(@Param('id') id: string, @SiteId() siteId: string): Promise<OutboundDeliveryShippingResponseDto> {
    return this.shipmentsService.getShipping(id, siteId);
  }

  // Returns a delivery with its lines and the order or PO each is for
  @Get(':id')
  @RequirePermission(SITE_OUTBOUND_DELIVERIES.view)
  @ApiFindOutboundDelivery()
  findById(@Param('id') id: string): Promise<OutboundDeliveryDetailResponseDto> {
    return this.service.findById(id);
  }

  // Returns a page of the site's deliveries in the user's saved view
  @Get('table')
  @RequirePermission(SITE_OUTBOUND_DELIVERIES.view)
  @ApiGetOutboundDeliveryTable()
  getTable(@UserId() userId: string): Promise<OutboundDeliveryTableResponseDto> {
    return this.service.findForTable(userId);
  }

  // Counts the site's deliveries per tab
  @Get('counts')
  @RequirePermission(SITE_OUTBOUND_DELIVERIES.view)
  @ApiFindOutboundDeliveryCounts()
  findCounts(): Promise<OutboundDeliveryCountsResponseDto> {
    return this.service.findCounts();
  }

  // Returns one page of the packaging materials that can go into a package of the delivery
  @Get(':id/packages/:packageId/materials/candidates/table')
  @RequirePermission(SITE_OUTBOUND_DELIVERIES.packages.view)
  @ApiGetPackageMaterialCandidatesTable()
  getPackageMaterialCandidatesTable(
    @Param('id') id: string,
    @Param('packageId') packageId: string,
    @UserId() userId: string,
  ): Promise<PackageMaterialCandidateTableResponseDto> {
    this.logger.log(
      `GET /commerce-api/site/outbound-deliveries/${id}/packages/${packageId}/materials/candidates/table`,
    );
    return this.service.findPackageMaterialCandidatesTable(id, packageId, userId);
  }

  // Returns one page of the delivery's picks that still have units to pack
  @Get(':id/not-packed/table')
  @RequirePermission(SITE_OUTBOUND_DELIVERIES.view)
  @ApiGetOutboundDeliveryNotPackedTable()
  getNotPackedTable(
    @Param('id') id: string,
    @UserId() userId: string,
  ): Promise<OutboundDeliveryNotPackedTableResponseDto> {
    this.logger.log(`GET /commerce-api/site/outbound-deliveries/${id}/not-packed/table`);
    return this.service.findNotPackedTable(id, userId);
  }

  // What to pick for the delivery and where each item is stored
  @Get(':id/pick-list')
  @RequirePermission(SITE_OUTBOUND_DELIVERIES.view)
  getPickList(@Param('id') id: string): Promise<OutboundDeliveryPickListResponseDto> {
    return this.service.getPickList(id);
  }

  // The transport document a B2B order's next delivery travels with and whether its rule asks for one; null where none
  // applies
  @Get(':id/transport-document')
  @RequirePermission(SITE_OUTBOUND_DELIVERIES.view)
  findTransportDocument(@Param('id') id: string): Promise<OutboundDeliveryTransportDocumentResponseDto | null> {
    this.logger.log(`GET /commerce-api/site/outbound-deliveries/${id}/transport-document`);
    return this.service.findTransportDocument(id);
  }

  // Asks the courier where each package of the delivery's shipment stands
  @Get(':id/shipments/:shipmentId/tracking')
  @RequirePermission(SITE_OUTBOUND_DELIVERIES.view)
  @ApiGetShipmentTracking()
  getShipmentTracking(
    @Param('id') id: string,
    @Param('shipmentId') shipmentId: string,
  ): Promise<OutboundDeliveryShipmentTrackingResponseDto> {
    this.logger.log(`GET /commerce-api/site/outbound-deliveries/${id}/shipments/${shipmentId}/tracking`);
    return this.shipmentsService.getShipmentTracking(id, shipmentId);
  }

  // Returns the printable label of each package of the delivery's shipment
  @Get(':id/shipments/:shipmentId/labels')
  @RequirePermission(SITE_OUTBOUND_DELIVERIES.view)
  @ApiGetShipmentLabels()
  getShipmentLabels(
    @Param('id') id: string,
    @Param('shipmentId') shipmentId: string,
  ): Promise<OutboundDeliveryShipmentLabelsResponseDto> {
    this.logger.log(`GET /commerce-api/site/outbound-deliveries/${id}/shipments/${shipmentId}/labels`);
    return this.shipmentsService.getShipmentLabels(id, shipmentId);
  }

  // Returns one package's label as a PDF, read from the courier
  @Get(':id/shipments/:shipmentId/labels/:sequence/file')
  @RequirePermission(SITE_OUTBOUND_DELIVERIES.view)
  @ApiGetShipmentLabelFile()
  async getShipmentLabelFile(
    @Param('id') id: string,
    @Param('shipmentId') shipmentId: string,
    @Param('sequence', ParseIntPipe) sequence: number,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    this.logger.log(`GET /commerce-api/site/outbound-deliveries/${id}/shipments/${shipmentId}/labels/${sequence}/file`);
    const { buffer, filename } = await this.shipmentsService.getShipmentLabelFile(id, shipmentId, sequence);
    void reply
      .header('Content-Type', 'application/pdf')
      .header('Content-Disposition', `inline; filename="${filename}"`)
      .send(buffer);
  }

  // Returns the labels of the selected deliveries as one PDF, read from their couriers
  @Post('labels/file')
  @RequirePermission(SITE_OUTBOUND_DELIVERIES.view)
  @HttpCode(HttpStatus.OK)
  @ApiGetOutboundDeliveryLabelsFile()
  async getLabelsFile(@Body() dto: PrintOutboundDeliveryLabelsDto, @Res() reply: FastifyReply): Promise<void> {
    this.logger.log(`POST /commerce-api/site/outbound-deliveries/labels/file — ${dto.deliveryIds.length} deliveries`);
    const { buffer, filename } = await this.shipmentsService.getDeliveryLabelsFile(dto.deliveryIds);
    void reply
      .header('Content-Type', 'application/pdf')
      .header('Content-Disposition', `inline; filename="${filename}"`)
      .send(buffer);
  }

  // Deletes an open, empty package of the delivery, restocking or writing off its material
  @Delete(':id/packages/:packageId')
  @RequirePermission(SITE_OUTBOUND_DELIVERIES.packages.delete)
  @ApiDeleteDeliveryPackage()
  deletePackage(
    @Param('id') id: string,
    @Param('packageId') packageId: string,
    @Query() query: RestockQueryDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/site/outbound-deliveries/${id}/packages/${packageId}`);
    return this.service.deletePackage(id, packageId, query);
  }

  // Takes a material out of a package of the delivery, restocking or writing it off
  @Delete(':id/packages/:packageId/materials/:materialId')
  @RequirePermission(SITE_OUTBOUND_DELIVERIES.packages.delete)
  @ApiRemoveDeliveryPackageMaterial()
  removePackageMaterial(
    @Param('id') id: string,
    @Param('packageId') packageId: string,
    @Param('materialId') materialId: string,
    @Query() query: RestockQueryDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(
      `DELETE /commerce-api/site/outbound-deliveries/${id}/packages/${packageId}/materials/${materialId}`,
    );
    return this.service.removePackageMaterial(id, packageId, materialId, query);
  }

  // Takes packed stock back out of a package of the delivery
  @Delete(':id/packages/:packageId/items/:packageItemId')
  @RequirePermission(SITE_OUTBOUND_DELIVERIES.packages.delete)
  @ApiUnpackDeliveryPackageItem()
  unpackItem(
    @Param('id') id: string,
    @Param('packageId') packageId: string,
    @Param('packageItemId') packageItemId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/site/outbound-deliveries/${id}/packages/${packageId}/items/${packageItemId}`);
    return this.service.unpackItem(id, packageId, packageItemId);
  }
}
