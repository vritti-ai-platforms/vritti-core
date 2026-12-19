import { Module } from '@nestjs/common';
import { OrderDeliveriesDomainRepository } from './repositories/order-deliveries.repository';
import { OrderDeliveriesDomainService } from './services/order-deliveries.service';

@Module({
  providers: [OrderDeliveriesDomainService, OrderDeliveriesDomainRepository],
  exports: [OrderDeliveriesDomainService],
})
export class OrderDeliveriesDomainModule {}
