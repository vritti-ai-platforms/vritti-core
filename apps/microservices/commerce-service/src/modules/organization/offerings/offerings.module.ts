import { InventoryItemsDomainModule } from '@domain/inventory-items/inventory-items.module';
import { OfferingBomDomainModule } from '@domain/offering-bom/offering-bom.module';
import { OfferingPropertiesDomainModule } from '@domain/offering-properties/offering-properties.module';
import { OfferingVariantsDomainModule } from '@domain/offering-variants/offering-variants.module';
import { OfferingsDomainModule } from '@domain/offerings/offerings.module';
import { PropertiesDomainModule } from '@domain/properties/properties.module';
import { UomConversionsDomainModule } from '@domain/uom-conversions/uom-conversions.module';
import { Module } from '@nestjs/common';
import { OrgOfferingPropertiesController } from './properties/offering-properties.controller';
import { OrgOfferingPropertiesService } from './properties/services/org-offering-properties.service';
import { PropertyValueResolverService } from './properties/services/property-value-resolver.service';
import { OrgOfferingsController } from './root/offerings.controller';
import { OrgOfferingsService } from './root/services/org-offerings.service';
import { OrgOfferingBomController } from './variants/bom/offering-bom.controller';
import { OrgOfferingBomService } from './variants/bom/services/offering-bom.service';
import { OrgOfferingVariantsController } from './variants/root/offering-variants.controller';

@Module({
  // The API layer may import a domain module; domain modules never import each other
  imports: [
    OfferingsDomainModule,
    OfferingPropertiesDomainModule,
    PropertiesDomainModule,
    UomConversionsDomainModule,
    OfferingVariantsDomainModule,
    OfferingBomDomainModule,
    InventoryItemsDomainModule,
  ],
  controllers: [
    OrgOfferingsController,
    OrgOfferingPropertiesController,
    OrgOfferingVariantsController,
    OrgOfferingBomController,
  ],
  providers: [OrgOfferingBomService, OrgOfferingPropertiesService, OrgOfferingsService, PropertyValueResolverService],
})
export class OrgOfferingsModule {}
