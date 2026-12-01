import { OrderAllocationsDomainService } from '@domain/order-allocations/services/order-allocations.service';
import type { OrderPickListDto } from '@domain/orders/dto/entity/order-pick-list.dto';
import { AddOrderPackagingDto } from '@domain/orders/dto/request/add-order-packaging.dto';
import { ChangeOrderAllocationDto } from '@domain/orders/dto/request/change-order-allocation.dto';
import { RemoveOrderPackagingDto } from '@domain/orders/dto/request/remove-order-packaging.dto';
import { UnverifyOrderAllocationDto } from '@domain/orders/dto/request/unverify-order-allocation.dto';
import { VerifyOrderAllocationDto } from '@domain/orders/dto/request/verify-order-allocation.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { RpcLeCurrencyCode } from '@vritti/api-sdk/nats';
import { OrdersPackingService } from './services/orders-packing.service';
import { OrdersStockService } from './services/orders-stock.service';

@Controller()
export class OrdersPackingController {
  private readonly logger = new Logger(OrdersPackingController.name);

  constructor(
    private readonly service: OrdersPackingService,
    private readonly allocationsService: OrderAllocationsDomainService,
    private readonly stockService: OrdersStockService,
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

  // Marks one pick of the order checked — by the code scanned off the stock or by naming the pick — and answers with
  // the pick list as it now reads
  @MessagePattern({ cmd: 'site.orders.verifyAllocation' })
  async verifyAllocation(@Payload() dto: VerifyOrderAllocationDto): Promise<OrderPickListDto> {
    this.logger.log(`orders.verifyAllocation — id: ${dto.id}`);
    await this.allocationsService.verify(dto.id, { code: dto.code, allocationId: dto.allocationId });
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

  // Gives up packaging material held for the order, and answers with the pick list as it now reads
  @MessagePattern({ cmd: 'site.orders.removePackaging' })
  async removePackaging(@Payload() dto: RemoveOrderPackagingDto): Promise<OrderPickListDto> {
    this.logger.log(`orders.removePackaging — id: ${dto.id}, allocation: ${dto.allocationId}`);
    await this.allocationsService.removePackaging(dto.id, dto.allocationId);
    return this.service.pickList(dto.id);
  }
}
