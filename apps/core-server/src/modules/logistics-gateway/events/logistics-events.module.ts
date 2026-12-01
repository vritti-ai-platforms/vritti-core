import { Module } from '@nestjs/common';
import { ScopedNatsClientService } from '@/services/scoped-nats-client.service';
import { ShipmentStatusConsumer } from './services/shipment-status.consumer';

// What core does with the events logistics-service publishes
@Module({
  providers: [ScopedNatsClientService, ShipmentStatusConsumer],
})
export class LogisticsEventsModule {}
