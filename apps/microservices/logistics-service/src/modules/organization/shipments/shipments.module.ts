import { ProvidersDomainModule } from '@domain/providers/providers.module';
import { ShipmentsDomainModule } from '@domain/shipments/shipments.module';
import { WebhookEventsDomainModule } from '@domain/webhook-events/webhook-events.module';
import { Module } from '@nestjs/common';
import { ShipmentsRootService } from './root/services/shipments-root.service';
import { ShipmentsRootController } from './root/shipments-root.controller';
import { ShipmentTrackingService } from './tracking/services/shipment-tracking.service';

// Shipments and everything that happens to one: `root` books and cancels a parcel, `tracking` applies what a provider
// reports about it. The domain modules never import each other, so the sequences that span them live in these
// services. The tracking service is exported for the webhook ingest
@Module({
  imports: [ProvidersDomainModule, ShipmentsDomainModule, WebhookEventsDomainModule],
  controllers: [ShipmentsRootController],
  providers: [
    // Root
    ShipmentsRootService,
    // Tracking
    ShipmentTrackingService,
  ],
  exports: [ShipmentTrackingService],
})
export class OrgShipmentsModule {}
