import { AddOrderItemsDto } from '@domain/orders/dto/request/add-order-items.dto';
import { RemoveOrderItemDto } from '@domain/orders/dto/request/remove-order-item.dto';
import { UpdateOrderItemDto } from '@domain/orders/dto/request/update-order-item.dto';
import { OrdersDomainService } from '@domain/orders/services/orders.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { OrderOutboundDeliveriesService } from '../outbound-deliveries/services/order-outbound-deliveries.service';

@Controller()
export class OrdersItemsController {
  private readonly logger = new Logger(OrdersItemsController.name);

  constructor(
    private readonly service: OrdersDomainService,
    private readonly deliveriesService: OrderOutboundDeliveriesService,
  ) {}

  // Adds inventory items the site carries to an order staff placed, all of them or none
  @MessagePattern({ cmd: 'site.orders.items.add' })
  async add(@Payload() dto: AddOrderItemsDto): Promise<CreateResponseDto<{ id: string }[]>> {
    this.logger.log(`orders.items.add — id: ${dto.id}, ${dto.items.length} items`);
    return this.deliveriesService.withSync(dto.id, () => this.service.addItems(dto));
  }

  // Changes the quantity, price and tax rate of one line of an order staff placed
  @MessagePattern({ cmd: 'site.orders.items.update' })
  async update(@Payload() dto: UpdateOrderItemDto): Promise<SuccessResponseDto> {
    this.logger.log(`orders.items.update — id: ${dto.id}, item: ${dto.itemId}`);
    return this.deliveriesService.withSync(dto.id, () => this.service.updateItem(dto));
  }

  // Removes one line of an order staff placed
  @MessagePattern({ cmd: 'site.orders.items.remove' })
  async remove(@Payload() dto: RemoveOrderItemDto): Promise<SuccessResponseDto> {
    this.logger.log(`orders.items.remove — id: ${dto.id}, item: ${dto.itemId}`);
    return this.deliveriesService.withSync(dto.id, async () => {
      await this.deliveriesService.removeLine(dto.id, dto.itemId);
      return this.service.removeItem(dto);
    });
  }
}
