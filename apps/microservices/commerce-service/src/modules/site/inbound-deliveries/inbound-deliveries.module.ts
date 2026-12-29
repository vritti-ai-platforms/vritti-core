import { InboundDeliveriesDomainModule } from '@domain/inbound-deliveries/inbound-deliveries.module';
import { PurchasesDomainModule } from '@domain/purchases/purchases.module';
import { SupplierTermsDomainModule } from '@domain/supplier-terms/supplier-terms.module';
import { UomConversionsDomainModule } from '@domain/uom-conversions/uom-conversions.module';
import { Module } from '@nestjs/common';
import { SiteImportLandingModule } from '../import-landing/import-landing.module';
import { InboundDeliveriesLinesController } from './lines/inbound-deliveries-lines.controller';
import { InboundDeliveriesLinesService } from './lines/services/inbound-deliveries-lines.service';
import { InboundDeliveriesRootController } from './root/inbound-deliveries-root.controller';
import { InboundDeliveriesService } from './root/services/inbound-deliveries-root.service';

@Module({
  imports: [
    InboundDeliveriesDomainModule,
    SupplierTermsDomainModule,
    PurchasesDomainModule,
    UomConversionsDomainModule,
    SiteImportLandingModule,
  ],
  controllers: [InboundDeliveriesRootController, InboundDeliveriesLinesController],
  providers: [
    // Root
    InboundDeliveriesService,
    // Lines
    InboundDeliveriesLinesService,
  ],
  exports: [InboundDeliveriesService, InboundDeliveriesLinesService],
})
export class SiteInboundDeliveriesModule {}
