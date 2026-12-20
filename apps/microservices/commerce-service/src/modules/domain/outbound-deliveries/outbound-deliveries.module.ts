import { Module } from '@nestjs/common';
import { OutboundDeliveriesDomainRepository } from './repositories/outbound-deliveries.repository';
import { OutboundDeliveriesDomainService } from './services/outbound-deliveries.service';

@Module({
  providers: [OutboundDeliveriesDomainService, OutboundDeliveriesDomainRepository],
  exports: [OutboundDeliveriesDomainService, OutboundDeliveriesDomainRepository],
})
export class OutboundDeliveriesDomainModule {}
