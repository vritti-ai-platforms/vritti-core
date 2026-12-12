import type { PackageMaterialCandidateRowDto } from '@domain/inventory-items/dto/entity/package-material-candidate-row.dto';
import { OrderAllocationsDomainService } from '@domain/order-allocations/services/order-allocations.service';
import { AddOrderPackageMaterialDto } from '@domain/order-packages/dto/request/add-order-package-material.dto';
import { AddOrderPackageMaterialsDto } from '@domain/order-packages/dto/request/add-order-package-materials.dto';
import { CreateOrderPackageDto } from '@domain/order-packages/dto/request/create-order-package.dto';
import { DeleteOrderPackageDto } from '@domain/order-packages/dto/request/delete-order-package.dto';
import { MoveOrderPackageDto } from '@domain/order-packages/dto/request/move-order-package.dto';
import { RemoveOrderPackageMaterialDto } from '@domain/order-packages/dto/request/remove-order-package-material.dto';
import { ReopenOrderPackageDto } from '@domain/order-packages/dto/request/reopen-order-package.dto';
import { SealOrderPackageDto } from '@domain/order-packages/dto/request/seal-order-package.dto';
import { UnpackOrderPackageItemDto } from '@domain/order-packages/dto/request/unpack-order-package-item.dto';
import { UpdateOrderPackageMaterialDto } from '@domain/order-packages/dto/request/update-order-package-material.dto';
import type { OrderNotPackedRowDto } from '@domain/orders/dto/entity/order-not-packed-row.dto';
import type { OrderPickListDto } from '@domain/orders/dto/entity/order-pick-list.dto';
import { AddOrderPackagingDto } from '@domain/orders/dto/request/add-order-packaging.dto';
import { ChangeOrderAllocationDto } from '@domain/orders/dto/request/change-order-allocation.dto';
import { RemoveOrderPackagingDto } from '@domain/orders/dto/request/remove-order-packaging.dto';
import { UnverifyOrderAllocationDto } from '@domain/orders/dto/request/unverify-order-allocation.dto';
import { VerifyOrderAllocationDto } from '@domain/orders/dto/request/verify-order-allocation.dto';
import { OrdersDomainService } from '@domain/orders/services/orders.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { RpcLeCurrencyCode } from '@vritti/platform/tenancy/nats';
import { OrdersPackagesService } from './services/orders-packages.service';
import { OrdersPackingService } from './services/orders-packing.service';
import { OrdersStockService } from './services/orders-stock.service';

@Controller()
export class OrdersPackingController {
  private readonly logger = new Logger(OrdersPackingController.name);

  constructor(
    private readonly service: OrdersPackingService,
    private readonly ordersService: OrdersDomainService,
    private readonly allocationsService: OrderAllocationsDomainService,
    private readonly stockService: OrdersStockService,
    private readonly packagesService: OrdersPackagesService,
  ) {}

  @MessagePattern({ cmd: 'site.orders.pickList' })
  async pickList(@Payload() data: { id: string }): Promise<OrderPickListDto> {
    this.logger.log(`orders.pickList — id: ${data.id}`);
    return this.service.pickList(data.id);
  }

  // Moves one pick of the order to other stock of the same item, and answers with the pick list as it now reads
  @MessagePattern({ cmd: 'site.orders.changeAllocation' })
  async changeAllocation(
    @Payload() dto: ChangeOrderAllocationDto,
    @RpcLeCurrencyCode() currencyCode: string,
  ): Promise<OrderPickListDto> {
    this.logger.log(`orders.changeAllocation — id: ${dto.id}, allocation: ${dto.allocationId}`);
    await this.stockService.changeAllocation(dto, currencyCode);
    return this.service.pickList(dto.id);
  }

  // Marks one pick of the order checked, or packs it into the package named, and answers with the pick list
  @MessagePattern({ cmd: 'site.orders.verifyAllocation' })
  async verifyAllocation(@Payload() dto: VerifyOrderAllocationDto): Promise<OrderPickListDto> {
    this.logger.log(`orders.verifyAllocation — id: ${dto.id}, package: ${dto.packageId ?? '-'}`);
    await this.packagesService.verifyAllocation(dto);
    return this.service.pickList(dto.id);
  }

  // Takes back the check of one pick, and answers with the pick list as it now reads
  @MessagePattern({ cmd: 'site.orders.unverifyAllocation' })
  async unverifyAllocation(@Payload() dto: UnverifyOrderAllocationDto): Promise<OrderPickListDto> {
    this.logger.log(`orders.unverifyAllocation — id: ${dto.id}, allocation: ${dto.allocationId}`);
    await this.allocationsService.unverify(dto.id, dto.allocationId);
    return this.service.pickList(dto.id);
  }

  // Holds packaging material for the order, and answers with the pick list as it now reads
  @MessagePattern({ cmd: 'site.orders.addPackaging' })
  async addPackaging(@Payload() dto: AddOrderPackagingDto): Promise<OrderPickListDto> {
    this.logger.log(`orders.addPackaging — id: ${dto.id}, item: ${dto.inventoryItemId}`);
    await this.allocationsService.addPackaging(dto.id, dto.inventoryItemId, dto.quantity);
    return this.service.pickList(dto.id);
  }

  // Opens a new package for the order, from a packaging type or in the item's own packaging
  @MessagePattern({ cmd: 'site.orders.createPackage' })
  async createPackage(
    @Payload() dto: CreateOrderPackageDto,
  ): Promise<CreateResponseDto<{ id: string; label: string }>> {
    this.logger.log(`orders.createPackage — id: ${dto.id}, type: ${dto.packagingTypeId ?? '-'}`);
    return this.packagesService.createPackage(dto);
  }

  // Puts packaging material into a package
  @MessagePattern({ cmd: 'site.orders.addPackageMaterial' })
  async addPackageMaterial(@Payload() dto: AddOrderPackageMaterialDto): Promise<CreateResponseDto<{ id: string }>> {
    this.logger.log(
      `orders.addPackageMaterial — id: ${dto.id}, package: ${dto.packageId}, item: ${dto.inventoryItemId}`,
    );
    return this.packagesService.addPackageMaterial(dto);
  }

  // Puts many packaging materials into a package at once, all of them or none
  @MessagePattern({ cmd: 'site.orders.addPackageMaterials' })
  async addPackageMaterials(@Payload() dto: AddOrderPackageMaterialsDto): Promise<SuccessResponseDto> {
    this.logger.log(`orders.addPackageMaterials — id: ${dto.id}, package: ${dto.packageId}, ${dto.items.length} items`);
    return this.packagesService.addPackageMaterials(dto);
  }

  // Changes how much of one material a package takes
  @MessagePattern({ cmd: 'site.orders.updatePackageMaterial' })
  async updatePackageMaterial(
    @Payload() dto: UpdateOrderPackageMaterialDto,
    @RpcLeCurrencyCode() currencyCode: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(
      `orders.updatePackageMaterial — id: ${dto.id}, package: ${dto.packageId}, material: ${dto.materialId}`,
    );
    return this.packagesService.updatePackageMaterial(dto, currencyCode);
  }

  // Seals a package with its weight and size
  @MessagePattern({ cmd: 'site.orders.sealPackage' })
  async sealPackage(@Payload() dto: SealOrderPackageDto): Promise<SuccessResponseDto> {
    this.logger.log(`orders.sealPackage — id: ${dto.id}, package: ${dto.packageId}`);
    return this.packagesService.sealPackage(dto);
  }

  // Opens a sealed package again
  @MessagePattern({ cmd: 'site.orders.reopenPackage' })
  async reopenPackage(@Payload() dto: ReopenOrderPackageDto): Promise<SuccessResponseDto> {
    this.logger.log(`orders.reopenPackage — id: ${dto.id}, package: ${dto.packageId}`);
    return this.packagesService.reopenPackage(dto);
  }

  // Moves a packed package to another shipping area while it waits for its courier
  @MessagePattern({ cmd: 'site.orders.movePackage' })
  async movePackage(@Payload() dto: MoveOrderPackageDto): Promise<SuccessResponseDto> {
    this.logger.log(`orders.movePackage — id: ${dto.id}, package: ${dto.packageId}, to: ${dto.shippingLocationId}`);
    return this.packagesService.movePackage(dto);
  }

  // Returns one page of the order's picks that still have units to pack
  @MessagePattern({ cmd: 'site.orders.notPackedTable' })
  notPackedTable(
    @Payload() data: { id: string } & TableState,
  ): Promise<{ result: OrderNotPackedRowDto[]; count: number }> {
    const { id, ...state } = data;
    this.logger.log(`orders.notPackedTable — id: ${id}`);
    return this.ordersService.findNotPackedForTable(id, state);
  }

  // Returns one page of the packaging material a package can take, to add from
  @MessagePattern({ cmd: 'site.orders.packageMaterialCandidatesTable' })
  packageMaterialCandidatesTable(
    @Payload() data: { id: string; packageId: string } & TableState,
  ): Promise<{ result: PackageMaterialCandidateRowDto[]; count: number }> {
    const { id, packageId, ...state } = data;
    this.logger.log(`orders.packageMaterialCandidatesTable — id: ${id}, package: ${packageId}`);
    return this.packagesService.findPackageMaterialCandidatesTable(id, packageId, state);
  }

  // Gives up packaging material held for the order, and answers with the pick list as it now reads
  @MessagePattern({ cmd: 'site.orders.removePackaging' })
  async removePackaging(@Payload() dto: RemoveOrderPackagingDto): Promise<OrderPickListDto> {
    this.logger.log(`orders.removePackaging — id: ${dto.id}, allocation: ${dto.allocationId}`);
    await this.allocationsService.removePackaging(dto.id, dto.allocationId);
    return this.service.pickList(dto.id);
  }

  // Removes an empty package
  @MessagePattern({ cmd: 'site.orders.deletePackage' })
  async deletePackage(
    @Payload() dto: DeleteOrderPackageDto,
    @RpcLeCurrencyCode() currencyCode: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`orders.deletePackage — id: ${dto.id}, package: ${dto.packageId}`);
    return this.packagesService.deletePackage(dto, currencyCode);
  }

  // Takes one material out of a package
  @MessagePattern({ cmd: 'site.orders.removePackageMaterial' })
  async removePackageMaterial(
    @Payload() dto: RemoveOrderPackageMaterialDto,
    @RpcLeCurrencyCode() currencyCode: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(
      `orders.removePackageMaterial — id: ${dto.id}, package: ${dto.packageId}, material: ${dto.materialId}`,
    );
    return this.packagesService.removePackageMaterial(dto, currencyCode);
  }

  // Takes order stock back out of a package
  @MessagePattern({ cmd: 'site.orders.unpackItem' })
  async unpackItem(@Payload() dto: UnpackOrderPackageItemDto): Promise<SuccessResponseDto> {
    this.logger.log(`orders.unpackItem — id: ${dto.id}, package: ${dto.packageId}, item: ${dto.packageItemId}`);
    return this.packagesService.unpackItem(dto);
  }
}
