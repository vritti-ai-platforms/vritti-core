import { DeliveryAllocationsDomainService } from '@domain/delivery-allocations/services/delivery-allocations.service';
import { AddDeliveryPackageMaterialDto } from '@domain/delivery-packages/dto/request/add-delivery-package-material.dto';
import { AddDeliveryPackageMaterialsDto } from '@domain/delivery-packages/dto/request/add-delivery-package-materials.dto';
import { CreateDeliveryPackageDto } from '@domain/delivery-packages/dto/request/create-delivery-package.dto';
import { DeleteDeliveryPackageDto } from '@domain/delivery-packages/dto/request/delete-delivery-package.dto';
import { MoveDeliveryPackageDto } from '@domain/delivery-packages/dto/request/move-delivery-package.dto';
import { RemoveDeliveryPackageMaterialDto } from '@domain/delivery-packages/dto/request/remove-delivery-package-material.dto';
import { ReopenDeliveryPackageDto } from '@domain/delivery-packages/dto/request/reopen-delivery-package.dto';
import { SealDeliveryPackageDto } from '@domain/delivery-packages/dto/request/seal-delivery-package.dto';
import { UnpackDeliveryPackageItemDto } from '@domain/delivery-packages/dto/request/unpack-delivery-package-item.dto';
import { UpdateDeliveryPackageMaterialDto } from '@domain/delivery-packages/dto/request/update-delivery-package-material.dto';
import type { PackageMaterialCandidateRowDto } from '@domain/inventory-items/dto/entity/package-material-candidate-row.dto';
import type { OutboundDeliveryNotPackedRowDto } from '@domain/outbound-deliveries/dto/entity/outbound-delivery-not-packed-row.dto';
import type { OutboundDeliveryPickListDto } from '@domain/outbound-deliveries/dto/entity/outbound-delivery-pick-list.dto';
import { AddOutboundDeliveryPackagingDto } from '@domain/outbound-deliveries/dto/request/add-outbound-delivery-packaging.dto';
import { ChangeDeliveryAllocationDto } from '@domain/outbound-deliveries/dto/request/change-delivery-allocation.dto';
import { RemoveOutboundDeliveryPackagingDto } from '@domain/outbound-deliveries/dto/request/remove-outbound-delivery-packaging.dto';
import { UnverifyDeliveryAllocationDto } from '@domain/outbound-deliveries/dto/request/unverify-delivery-allocation.dto';
import { VerifyDeliveryAllocationDto } from '@domain/outbound-deliveries/dto/request/verify-delivery-allocation.dto';
import { WeighDeliveryAllocationDto } from '@domain/outbound-deliveries/dto/request/weigh-delivery-allocation.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { RpcLeCurrencyCode } from '@vritti/platform/tenancy/nats';
import { OutboundDeliveriesPackagesService } from './services/outbound-deliveries-packages.service';
import { OutboundDeliveriesPackingService } from './services/outbound-deliveries-packing.service';
import { OutboundDeliveriesStockService } from './services/outbound-deliveries-stock.service';

@Controller()
export class OutboundDeliveriesPackingController {
  private readonly logger = new Logger(OutboundDeliveriesPackingController.name);

  constructor(
    private readonly service: OutboundDeliveriesPackingService,
    private readonly allocationsService: DeliveryAllocationsDomainService,
    private readonly stockService: OutboundDeliveriesStockService,
    private readonly packagesService: OutboundDeliveriesPackagesService,
  ) {}

  @MessagePattern({ cmd: 'site.outboundDeliveries.pickList' })
  async pickList(@Payload() data: { id: string }): Promise<OutboundDeliveryPickListDto> {
    this.logger.log(`outboundDeliveries.pickList — id: ${data.id}`);
    return this.service.pickList(data.id);
  }

  // Moves one pick of the delivery to other stock of the same item, and answers with the pick list as it now reads
  @MessagePattern({ cmd: 'site.outboundDeliveries.changeAllocation' })
  async changeAllocation(
    @Payload() dto: ChangeDeliveryAllocationDto,
    @RpcLeCurrencyCode() currencyCode: string,
  ): Promise<OutboundDeliveryPickListDto> {
    this.logger.log(`outboundDeliveries.changeAllocation — id: ${dto.id}, allocation: ${dto.allocationId}`);
    await this.stockService.changeAllocation(dto, currencyCode);
    return this.service.pickList(dto.id);
  }

  // Sets what a pick of pieces weighs, and answers with the pick list as it now reads
  @MessagePattern({ cmd: 'site.outboundDeliveries.weighAllocation' })
  async weighAllocation(
    @Payload() dto: WeighDeliveryAllocationDto,
    @RpcLeCurrencyCode() currencyCode: string,
  ): Promise<OutboundDeliveryPickListDto> {
    this.logger.log(`outboundDeliveries.weighAllocation — id: ${dto.id}, allocation: ${dto.allocationId}`);
    await this.stockService.weighAllocation(dto, currencyCode);
    return this.service.pickList(dto.id);
  }

  // Marks one pick of the delivery checked, or packs it into the package named, and answers with the pick list
  @MessagePattern({ cmd: 'site.outboundDeliveries.verifyAllocation' })
  async verifyAllocation(@Payload() dto: VerifyDeliveryAllocationDto): Promise<OutboundDeliveryPickListDto> {
    this.logger.log(`outboundDeliveries.verifyAllocation — id: ${dto.id}, package: ${dto.packageId ?? '-'}`);
    await this.packagesService.verifyAllocation(dto);
    return this.service.pickList(dto.id);
  }

  // Takes back the check of one pick, and answers with the pick list as it now reads
  @MessagePattern({ cmd: 'site.outboundDeliveries.unverifyAllocation' })
  async unverifyAllocation(@Payload() dto: UnverifyDeliveryAllocationDto): Promise<OutboundDeliveryPickListDto> {
    this.logger.log(`outboundDeliveries.unverifyAllocation — id: ${dto.id}, allocation: ${dto.allocationId}`);
    await this.allocationsService.unverify(dto.id, dto.allocationId);
    return this.service.pickList(dto.id);
  }

  // Holds packaging material for the order, and answers with the pick list as it now reads
  @MessagePattern({ cmd: 'site.outboundDeliveries.addPackaging' })
  async addPackaging(@Payload() dto: AddOutboundDeliveryPackagingDto): Promise<OutboundDeliveryPickListDto> {
    this.logger.log(`outboundDeliveries.addPackaging — id: ${dto.id}, item: ${dto.inventoryItemId}`);
    await this.allocationsService.addPackaging(dto.id, dto.inventoryItemId, dto.quantity);
    return this.service.pickList(dto.id);
  }

  // Opens a new package for the order, from a packaging type or in the item's own packaging
  @MessagePattern({ cmd: 'site.outboundDeliveries.createPackage' })
  async createPackage(
    @Payload() dto: CreateDeliveryPackageDto,
  ): Promise<CreateResponseDto<{ id: string; label: string }>> {
    this.logger.log(`outboundDeliveries.createPackage — id: ${dto.id}, type: ${dto.packagingTypeId ?? '-'}`);
    return this.packagesService.createPackage(dto);
  }

  // Puts packaging material into a package
  @MessagePattern({ cmd: 'site.outboundDeliveries.addPackageMaterial' })
  async addPackageMaterial(@Payload() dto: AddDeliveryPackageMaterialDto): Promise<CreateResponseDto<{ id: string }>> {
    this.logger.log(
      `outboundDeliveries.addPackageMaterial — id: ${dto.id}, package: ${dto.packageId}, item: ${dto.inventoryItemId}`,
    );
    return this.packagesService.addPackageMaterial(dto);
  }

  // Puts many packaging materials into a package at once, all of them or none
  @MessagePattern({ cmd: 'site.outboundDeliveries.addPackageMaterials' })
  async addPackageMaterials(@Payload() dto: AddDeliveryPackageMaterialsDto): Promise<SuccessResponseDto> {
    this.logger.log(
      `outboundDeliveries.addPackageMaterials — id: ${dto.id}, package: ${dto.packageId}, ${dto.items.length} items`,
    );
    return this.packagesService.addPackageMaterials(dto);
  }

  // Changes how much of one material a package takes
  @MessagePattern({ cmd: 'site.outboundDeliveries.updatePackageMaterial' })
  async updatePackageMaterial(
    @Payload() dto: UpdateDeliveryPackageMaterialDto,
    @RpcLeCurrencyCode() currencyCode: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(
      `outboundDeliveries.updatePackageMaterial — id: ${dto.id}, package: ${dto.packageId}, material: ${dto.materialId}`,
    );
    return this.packagesService.updatePackageMaterial(dto, currencyCode);
  }

  // Seals a package with its weight and size
  @MessagePattern({ cmd: 'site.outboundDeliveries.sealPackage' })
  async sealPackage(@Payload() dto: SealDeliveryPackageDto): Promise<SuccessResponseDto> {
    this.logger.log(`outboundDeliveries.sealPackage — id: ${dto.id}, package: ${dto.packageId}`);
    return this.packagesService.sealPackage(dto);
  }

  // Opens a sealed package again
  @MessagePattern({ cmd: 'site.outboundDeliveries.reopenPackage' })
  async reopenPackage(@Payload() dto: ReopenDeliveryPackageDto): Promise<SuccessResponseDto> {
    this.logger.log(`outboundDeliveries.reopenPackage — id: ${dto.id}, package: ${dto.packageId}`);
    return this.packagesService.reopenPackage(dto);
  }

  // Moves a packed package to another shipping area while it waits for its courier
  @MessagePattern({ cmd: 'site.outboundDeliveries.movePackage' })
  async movePackage(@Payload() dto: MoveDeliveryPackageDto): Promise<SuccessResponseDto> {
    this.logger.log(
      `outboundDeliveries.movePackage — id: ${dto.id}, package: ${dto.packageId}, to: ${dto.shippingLocationId}`,
    );
    return this.packagesService.movePackage(dto);
  }

  // Returns one page of the delivery's picks that still have units to pack
  @MessagePattern({ cmd: 'site.outboundDeliveries.notPackedTable' })
  notPackedTable(
    @Payload() data: { id: string } & TableState,
  ): Promise<{ result: OutboundDeliveryNotPackedRowDto[]; count: number }> {
    const { id, ...state } = data;
    this.logger.log(`outboundDeliveries.notPackedTable — id: ${id}`);
    return this.service.findNotPackedForTable(id, state);
  }

  // Returns one page of the packaging material a package can take, to add from
  @MessagePattern({ cmd: 'site.outboundDeliveries.packageMaterialCandidatesTable' })
  packageMaterialCandidatesTable(
    @Payload() data: { id: string; packageId: string } & TableState,
  ): Promise<{ result: PackageMaterialCandidateRowDto[]; count: number }> {
    const { id, packageId, ...state } = data;
    this.logger.log(`outboundDeliveries.packageMaterialCandidatesTable — id: ${id}, package: ${packageId}`);
    return this.packagesService.findPackageMaterialCandidatesTable(id, packageId, state);
  }

  // Gives up packaging material held for the order, and answers with the pick list as it now reads
  @MessagePattern({ cmd: 'site.outboundDeliveries.removePackaging' })
  async removePackaging(@Payload() dto: RemoveOutboundDeliveryPackagingDto): Promise<OutboundDeliveryPickListDto> {
    this.logger.log(`outboundDeliveries.removePackaging — id: ${dto.id}, allocation: ${dto.allocationId}`);
    await this.allocationsService.removePackaging(dto.id, dto.allocationId);
    return this.service.pickList(dto.id);
  }

  // Removes an empty package
  @MessagePattern({ cmd: 'site.outboundDeliveries.deletePackage' })
  async deletePackage(
    @Payload() dto: DeleteDeliveryPackageDto,
    @RpcLeCurrencyCode() currencyCode: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`outboundDeliveries.deletePackage — id: ${dto.id}, package: ${dto.packageId}`);
    return this.packagesService.deletePackage(dto, currencyCode);
  }

  // Takes one material out of a package
  @MessagePattern({ cmd: 'site.outboundDeliveries.removePackageMaterial' })
  async removePackageMaterial(
    @Payload() dto: RemoveDeliveryPackageMaterialDto,
    @RpcLeCurrencyCode() currencyCode: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(
      `outboundDeliveries.removePackageMaterial — id: ${dto.id}, package: ${dto.packageId}, material: ${dto.materialId}`,
    );
    return this.packagesService.removePackageMaterial(dto, currencyCode);
  }

  // Takes order stock back out of a package
  @MessagePattern({ cmd: 'site.outboundDeliveries.unpackItem' })
  async unpackItem(@Payload() dto: UnpackDeliveryPackageItemDto): Promise<SuccessResponseDto> {
    this.logger.log(
      `outboundDeliveries.unpackItem — id: ${dto.id}, package: ${dto.packageId}, item: ${dto.packageItemId}`,
    );
    return this.packagesService.unpackItem(dto);
  }
}
