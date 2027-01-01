import { ActivitiesDomainModule } from '@domain/activities/activities.module';
import { OfferingVariantsDomainModule } from '@domain/offering-variants/offering-variants.module';
import { PropertiesDomainModule } from '@domain/properties/properties.module';
import { UomDomainModule } from '@domain/uom/uom.module';
import { UomConversionsDomainModule } from '@domain/uom-conversions/uom-conversions.module';
import { Module } from '@nestjs/common';
import { OrgPropertiesController } from './properties.controller';
import { OrgPropertiesService } from './services/org-properties.service';

@Module({
  imports: [
    PropertiesDomainModule,
    OfferingVariantsDomainModule,
    UomConversionsDomainModule,
    ActivitiesDomainModule,
    UomDomainModule,
  ],
  controllers: [OrgPropertiesController],
  providers: [OrgPropertiesService],
})
export class OrgPropertiesModule {}
