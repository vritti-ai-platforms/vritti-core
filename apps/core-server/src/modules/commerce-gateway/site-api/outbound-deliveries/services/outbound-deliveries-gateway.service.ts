import type { AddDeliveryPackageMaterialDto } from '@commerce/outbound-deliveries/dto/request/add-delivery-package-material.dto';
import type { AddDeliveryPackageMaterialsDto } from '@commerce/outbound-deliveries/dto/request/add-delivery-package-materials.dto';
import type { AddOutboundDeliveryPackagingDto } from '@commerce/outbound-deliveries/dto/request/add-outbound-delivery-packaging.dto';
import type { ChangeDeliveryAllocationDto } from '@commerce/outbound-deliveries/dto/request/change-delivery-allocation.dto';
import type { CreateDeliveryPackageDto } from '@commerce/outbound-deliveries/dto/request/create-delivery-package.dto';
import type { MoveDeliveryPackageDto } from '@commerce/outbound-deliveries/dto/request/move-delivery-package.dto';
import type { RestockQueryDto } from '@commerce/outbound-deliveries/dto/request/restock-query.dto';
import type { ReverseOutboundDeliveryDto } from '@commerce/outbound-deliveries/dto/request/reverse-outbound-delivery.dto';
import type { SealDeliveryPackageDto } from '@commerce/outbound-deliveries/dto/request/seal-delivery-package.dto';
import type { SetOutboundDeliveryTransportDocumentDto } from '@commerce/outbound-deliveries/dto/request/set-outbound-delivery-transport-document.dto';
import type { UndoOutboundDeliveryPackingDto } from '@commerce/outbound-deliveries/dto/request/undo-outbound-delivery-packing.dto';
import type { UndoOutboundDeliveryPickListDto } from '@commerce/outbound-deliveries/dto/request/undo-outbound-delivery-pick-list.dto';
import type { UpdateDeliveryPackageMaterialDto } from '@commerce/outbound-deliveries/dto/request/update-delivery-package-material.dto';
import type { UpdateOutboundDeliveryShipmentStatusDto } from '@commerce/outbound-deliveries/dto/request/update-outbound-delivery-shipment-status.dto';
import type { UpdateOutboundDeliveryStatusDto } from '@commerce/outbound-deliveries/dto/request/update-outbound-delivery-status.dto';
import type { VerifyDeliveryAllocationDto } from '@commerce/outbound-deliveries/dto/request/verify-delivery-allocation.dto';
import type { WeighDeliveryAllocationDto } from '@commerce/outbound-deliveries/dto/request/weigh-delivery-allocation.dto';
import type { CreatedDeliveryPackageMaterialResponseDto } from '@commerce/outbound-deliveries/dto/response/created-delivery-package-material-response.dto';
import type { CreatedDeliveryPackageResponseDto } from '@commerce/outbound-deliveries/dto/response/created-delivery-package-response.dto';
import type { OutboundDeliveryNotPackedTableResponseDto } from '@commerce/outbound-deliveries/dto/response/outbound-delivery-not-packed-table-response.dto';
import type { OutboundDeliveryPickListResponseDto } from '@commerce/outbound-deliveries/dto/response/outbound-delivery-pick-list-response.dto';
import type {
  OutboundDeliveryCountsResponseDto,
  OutboundDeliveryDetailResponseDto,
  OutboundDeliveryResponseDto,
  OutboundDeliveryTableResponseDto,
  OutboundDeliveryTableRowResponseDto,
} from '@commerce/outbound-deliveries/dto/response/outbound-delivery-response.dto';
import type { OutboundDeliveryTransportDocumentResponseDto } from '@commerce/outbound-deliveries/dto/response/outbound-delivery-transport-document-response.dto';
import type { PackageMaterialCandidateTableResponseDto } from '@commerce/outbound-deliveries/dto/response/package-material-candidate-table-response.dto';
import { SiteDomainService } from '@domain/site/services/site.service';
import { Injectable, Logger } from '@nestjs/common';
import { TableStateService } from '@vritti/api-sdk/data-table';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import { NatsClientService } from '@vritti/api-sdk/nats';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

@Injectable()
export class OutboundDeliveriesGatewayService {
  private readonly logger = new Logger(OutboundDeliveriesGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly tableStateService: TableStateService,
    private readonly siteService: SiteDomainService,
  ) {}

  // Starts packing a delivery, or hands over one nobody ships, billed under the site's address
  async updateStatus(
    id: string,
    dto: UpdateOutboundDeliveryStatusDto,
    siteId: string,
  ): Promise<OutboundDeliveryResponseDto> {
    this.logger.log(`site.outboundDeliveries.updateStatus — id: ${id}, status: ${dto.status}`);
    const { address: siteAddress } = await this.siteService.findById(siteId);
    return this.nats.send('commerce', 'site.outboundDeliveries.updateStatus', { id, ...dto, siteAddress });
  }

  // Opens a new package for the delivery, from a packaging type or empty
  async createPackage(
    id: string,
    dto: CreateDeliveryPackageDto,
  ): Promise<CreateResponseDto<CreatedDeliveryPackageResponseDto>> {
    this.logger.log(
      `site.outboundDeliveries.createPackage — id: ${id}, packagingType: ${dto.packagingTypeId ?? 'none'}`,
    );
    return this.nats.send('commerce', 'site.outboundDeliveries.createPackage', { id, ...dto });
  }

  // Holds packaging material for a package of the delivery
  async addPackageMaterial(
    id: string,
    packageId: string,
    dto: AddDeliveryPackageMaterialDto,
  ): Promise<CreateResponseDto<CreatedDeliveryPackageMaterialResponseDto>> {
    this.logger.log(
      `site.outboundDeliveries.addPackageMaterial — id: ${id}, package: ${packageId}, item: ${dto.inventoryItemId}`,
    );
    return this.nats.send('commerce', 'site.outboundDeliveries.addPackageMaterial', { id, packageId, ...dto });
  }

  // Puts several packaging materials into a package of the delivery in one go
  async addPackageMaterials(
    id: string,
    packageId: string,
    dto: AddDeliveryPackageMaterialsDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(
      `site.outboundDeliveries.addPackageMaterials — id: ${id}, package: ${packageId}, ${dto.items.length} items`,
    );
    return this.nats.send('commerce', 'site.outboundDeliveries.addPackageMaterials', { id, packageId, ...dto });
  }

  // Moves the delivery's shipment to its next shipment status; commerce moves the delivery with it
  async updateShipmentStatus(
    id: string,
    dto: UpdateOutboundDeliveryShipmentStatusDto,
    siteId: string,
  ): Promise<OutboundDeliveryResponseDto> {
    this.logger.log(`site.outboundDeliveries.updateShipmentStatus — id: ${id}, shipmentStatus: ${dto.shipmentStatus}`);
    const { address: siteAddress } = await this.siteService.findById(siteId);
    return this.nats.send('commerce', 'site.outboundDeliveries.updateShipmentStatus', { id, ...dto, siteAddress });
  }

  // Records the transport document a B2B order's next delivery travels with
  async setTransportDocument(id: string, dto: SetOutboundDeliveryTransportDocumentDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.outboundDeliveries.transportDocument.set — id: ${id}`);
    return this.nats.send('commerce', 'site.outboundDeliveries.transportDocument.set', { id, ...dto });
  }

  // Takes a delivery to another of our sites back after it left
  async reverse(id: string, dto: ReverseOutboundDeliveryDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.outboundDeliveries.reverse — id: ${id}`);
    return this.nats.send('commerce', 'site.outboundDeliveries.reverse', { deliveryId: id, ...dto });
  }

  // Changes how much of a material a package of the delivery uses
  async updatePackageMaterial(
    id: string,
    packageId: string,
    materialId: string,
    dto: UpdateDeliveryPackageMaterialDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(
      `site.outboundDeliveries.updatePackageMaterial — id: ${id}, package: ${packageId}, material: ${materialId}`,
    );
    return this.nats.send('commerce', 'site.outboundDeliveries.updatePackageMaterial', {
      id,
      packageId,
      materialId,
      ...dto,
    });
  }

  // Takes the order back to unfulfilled, deleting its packages and freeing the stock set aside for it
  async undoPickList(id: string, dto: UndoOutboundDeliveryPickListDto): Promise<SuccessResponseDto> {
    this.logger.log(
      `site.outboundDeliveries.undoPickList — id: ${id}, materialReturns: ${dto.materialReturns?.length ?? 0}`,
    );
    return this.nats.send('commerce', 'site.outboundDeliveries.undoPickList', { id, ...dto });
  }

  // Reopens the packing of an order before pickup, keeping its packed stock in the shipping area or moving it to storage
  async undoPacking(id: string, dto: UndoOutboundDeliveryPackingDto): Promise<SuccessResponseDto> {
    this.logger.log(
      `site.outboundDeliveries.undoPacking — id: ${id}, stock: ${dto.stock}, location: ${dto.locationId ?? 'none'}`,
    );
    return this.nats.send('commerce', 'site.outboundDeliveries.undoPacking', { id, ...dto });
  }

  // Returns a delivery with its lines and the order or PO each is for
  async findById(id: string): Promise<OutboundDeliveryDetailResponseDto> {
    this.logger.log(`site.outboundDeliveries.findById — id: ${id}`);
    return this.nats.send('commerce', 'site.outboundDeliveries.findById', { id });
  }

  // Returns a page of the site's deliveries for its table, in the user's saved view
  async findForTable(userId: string): Promise<OutboundDeliveryTableResponseDto> {
    this.logger.log('site.outboundDeliveries.table');
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      'commerce-site-outbound-deliveries',
    );
    const { result, count } = await this.nats.send<{ result: OutboundDeliveryTableRowResponseDto[]; count: number }>(
      'commerce',
      'site.outboundDeliveries.table',
      state,
    );
    return { result, count, state, activeViewId };
  }

  // Counts the site's deliveries per tab
  async findCounts(): Promise<OutboundDeliveryCountsResponseDto> {
    this.logger.log('site.outboundDeliveries.findCounts');
    return this.nats.send('commerce', 'site.outboundDeliveries.findCounts', {});
  }

  // What to pick for the delivery and where each item is stored
  async getPickList(id: string): Promise<OutboundDeliveryPickListResponseDto> {
    this.logger.log(`site.outboundDeliveries.pickList — id: ${id}`);
    return this.nats.send('commerce', 'site.outboundDeliveries.pickList', { id });
  }

  // Moves one pick of the delivery to other stock of the same item, and answers with the pick list as it now reads
  async changeAllocation(
    id: string,
    allocationId: string,
    dto: ChangeDeliveryAllocationDto,
  ): Promise<OutboundDeliveryPickListResponseDto> {
    this.logger.log(`site.outboundDeliveries.changeAllocation — id: ${id}, allocation: ${allocationId}`);
    return this.nats.send('commerce', 'site.outboundDeliveries.changeAllocation', { id, allocationId, ...dto });
  }

  // Sets what a pick counted in pieces weighs, and answers with the pick list as it now reads
  async weighAllocation(
    id: string,
    allocationId: string,
    dto: WeighDeliveryAllocationDto,
  ): Promise<OutboundDeliveryPickListResponseDto> {
    this.logger.log(`site.outboundDeliveries.weighAllocation — id: ${id}, allocation: ${allocationId}`);
    return this.nats.send('commerce', 'site.outboundDeliveries.weighAllocation', { id, allocationId, ...dto });
  }

  // Marks one pick of the delivery checked while packing, and answers with the pick list as it now reads
  async verifyAllocation(id: string, dto: VerifyDeliveryAllocationDto): Promise<OutboundDeliveryPickListResponseDto> {
    this.logger.log(`site.outboundDeliveries.verifyAllocation — id: ${id}`);
    if (!dto.code && !dto.allocationId) {
      throw new BadRequestException({
        label: 'Nothing to Verify',
        detail: 'Scan a code or choose the pick to verify.',
        errors: [{ field: 'code', message: 'Scan or enter a code' }],
      });
    }
    return this.nats.send('commerce', 'site.outboundDeliveries.verifyAllocation', { id, ...dto });
  }

  // Takes back the check of one pick of the delivery, and answers with the pick list as it now reads
  async unverifyAllocation(id: string, allocationId: string): Promise<OutboundDeliveryPickListResponseDto> {
    this.logger.log(`site.outboundDeliveries.unverifyAllocation — id: ${id}, allocation: ${allocationId}`);
    return this.nats.send('commerce', 'site.outboundDeliveries.unverifyAllocation', { id, allocationId });
  }

  // Holds packaging material for the delivery while it is packed, and answers with the pick list as it now reads
  async addPackaging(id: string, dto: AddOutboundDeliveryPackagingDto): Promise<OutboundDeliveryPickListResponseDto> {
    this.logger.log(`site.outboundDeliveries.addPackaging — id: ${id}, item: ${dto.inventoryItemId}`);
    return this.nats.send('commerce', 'site.outboundDeliveries.addPackaging', { id, ...dto });
  }

  // Gives up packaging material held for the delivery, and answers with the pick list as it now reads
  async removePackaging(id: string, allocationId: string): Promise<OutboundDeliveryPickListResponseDto> {
    this.logger.log(`site.outboundDeliveries.removePackaging — id: ${id}, allocation: ${allocationId}`);
    return this.nats.send('commerce', 'site.outboundDeliveries.removePackaging', { id, allocationId });
  }

  // Seals a package of the delivery at its weight and size
  async sealPackage(id: string, packageId: string, dto: SealDeliveryPackageDto): Promise<SuccessResponseDto> {
    this.logger.log(
      `site.outboundDeliveries.sealPackage — id: ${id}, package: ${packageId}, weightGrams: ${dto.weightGrams}`,
    );
    return this.nats.send('commerce', 'site.outboundDeliveries.sealPackage', { id, packageId, ...dto });
  }

  // Opens a sealed package of the delivery again
  async reopenPackage(id: string, packageId: string): Promise<SuccessResponseDto> {
    this.logger.log(`site.outboundDeliveries.reopenPackage — id: ${id}, package: ${packageId}`);
    return this.nats.send('commerce', 'site.outboundDeliveries.reopenPackage', { id, packageId });
  }

  // Moves a packed package of the delivery, and its stock, to another shipping location before pickup
  async movePackage(id: string, packageId: string, dto: MoveDeliveryPackageDto): Promise<SuccessResponseDto> {
    this.logger.log(
      `site.outboundDeliveries.movePackage — id: ${id}, package: ${packageId}, shippingLocation: ${dto.shippingLocationId}`,
    );
    return this.nats.send('commerce', 'site.outboundDeliveries.movePackage', { id, packageId, ...dto });
  }

  // Returns one page of the packaging materials that can go into a package of the delivery
  async findPackageMaterialCandidatesTable(
    id: string,
    packageId: string,
    userId: string,
  ): Promise<PackageMaterialCandidateTableResponseDto> {
    this.logger.log(`site.outboundDeliveries.packageMaterialCandidatesTable — id: ${id}, package: ${packageId}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      'commerce-site-outbound-delivery-package-material-candidates',
    );
    const { result, count } = await this.nats.send<
      Omit<PackageMaterialCandidateTableResponseDto, 'state' | 'activeViewId'>
    >('commerce', 'site.outboundDeliveries.packageMaterialCandidatesTable', { id, packageId, ...state });
    return { result, count, state, activeViewId };
  }

  // Returns one page of the delivery's picks that still have units to pack
  async findNotPackedTable(id: string, userId: string): Promise<OutboundDeliveryNotPackedTableResponseDto> {
    this.logger.log(`site.outboundDeliveries.notPackedTable — id: ${id}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      'commerce-site-outbound-delivery-not-packed',
    );
    const { result, count } = await this.nats.send<
      Omit<OutboundDeliveryNotPackedTableResponseDto, 'state' | 'activeViewId'>
    >('commerce', 'site.outboundDeliveries.notPackedTable', { id, ...state });
    return { result, count, state, activeViewId };
  }

  // The transport document a B2B order's next delivery travels with and whether its rule asks for one
  async findTransportDocument(id: string): Promise<OutboundDeliveryTransportDocumentResponseDto | null> {
    this.logger.log(`site.outboundDeliveries.transportDocument.find — id: ${id}`);
    return this.nats.send('commerce', 'site.outboundDeliveries.transportDocument.find', { id });
  }

  // Deletes an open, empty package of the delivery, restocking or writing off its material
  async deletePackage(id: string, packageId: string, query: RestockQueryDto): Promise<SuccessResponseDto> {
    const restockLocationId = query.restockLocationId ?? null;
    this.logger.log(
      `site.outboundDeliveries.deletePackage — id: ${id}, package: ${packageId}, restockLocation: ${restockLocationId ?? 'wasted'}`,
    );
    return this.nats.send('commerce', 'site.outboundDeliveries.deletePackage', { id, packageId, restockLocationId });
  }

  // Takes a material out of a package of the delivery, restocking or writing it off
  async removePackageMaterial(
    id: string,
    packageId: string,
    materialId: string,
    query: RestockQueryDto,
  ): Promise<SuccessResponseDto> {
    const restockLocationId = query.restockLocationId ?? null;
    this.logger.log(
      `site.outboundDeliveries.removePackageMaterial — id: ${id}, package: ${packageId}, material: ${materialId}, restockLocation: ${restockLocationId ?? 'wasted'}`,
    );
    return this.nats.send('commerce', 'site.outboundDeliveries.removePackageMaterial', {
      id,
      packageId,
      materialId,
      restockLocationId,
    });
  }

  // Takes packed stock back out of a package of the delivery
  async unpackItem(id: string, packageId: string, packageItemId: string): Promise<SuccessResponseDto> {
    this.logger.log(
      `site.outboundDeliveries.unpackItem — id: ${id}, package: ${packageId}, packageItem: ${packageItemId}`,
    );
    return this.nats.send('commerce', 'site.outboundDeliveries.unpackItem', { id, packageId, packageItemId });
  }
}
