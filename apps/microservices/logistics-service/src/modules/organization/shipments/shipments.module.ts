import { ProviderAccountsDomainModule } from '@domain/provider-accounts/provider-accounts.module';
import { ProvidersDomainModule } from '@domain/providers/providers.module';
import { ShipmentPackagesDomainModule } from '@domain/shipment-packages/shipment-packages.module';
import { ShipmentsDomainModule } from '@domain/shipments/shipments.module';
import { WebhookEventsDomainModule } from '@domain/webhook-events/webhook-events.module';
import { Module } from '@nestjs/common';
import { ShipmentLabelsService } from './labels/services/shipment-labels.service';
import { ShipmentsLabelsController } from './labels/shipments-labels.controller';
import { ShipmentsRootService } from './root/services/shipments-root.service';
import { ShipmentsRootController } from './root/shipments-root.controller';
import { ShipmentHistoryService } from './tracking/services/shipment-history.service';
import { ShipmentTrackService } from './tracking/services/shipment-track.service';
import { ShipmentTrackingService } from './tracking/services/shipment-tracking.service';
import { ShipmentsTrackingController } from './tracking/shipments-tracking.controller';

@Module({
  imports: [
    ProviderAccountsDomainModule,
    ProvidersDomainModule,
    ShipmentPackagesDomainModule,
    ShipmentsDomainModule,
    WebhookEventsDomainModule,
  ],
  controllers: [ShipmentsRootController, ShipmentsTrackingController, ShipmentsLabelsController],
  providers: [
    // Root
    ShipmentsRootService,
    // Tracking
    ShipmentTrackingService,
    ShipmentTrackService,
    ShipmentHistoryService,
    // Labels
    ShipmentLabelsService,
  ],
  exports: [ShipmentTrackingService],
})
export class OrgShipmentsModule {}
