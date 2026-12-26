import { ActivitiesDomainModule } from '@domain/activities/activities.module';
import { OfferingVariantsDomainModule } from '@domain/offering-variants/offering-variants.module';
import { UomDomainModule } from '@domain/uom/uom.module';
import { UomDimensionsDomainModule } from '@domain/uom-dimensions/uom-dimensions.module';
import { Module } from '@nestjs/common';
import { OrgUomDimensionsService } from './dimensions/services/org-uom-dimensions.service';
import { UomDimensionsController } from './dimensions/uom-dimensions.controller';
import { OrgUomService } from './root/services/org-uom.service';
import { UomController } from './root/uom.controller';

@Module({
  imports: [UomDomainModule, UomDimensionsDomainModule, OfferingVariantsDomainModule, ActivitiesDomainModule],
  controllers: [UomController, UomDimensionsController],
  providers: [OrgUomService, OrgUomDimensionsService],
})
export class OrgUomModule {}
