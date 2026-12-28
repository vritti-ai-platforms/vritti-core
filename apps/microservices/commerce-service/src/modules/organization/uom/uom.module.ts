import { ActivitiesDomainModule } from '@domain/activities/activities.module';
import { OfferingVariantsDomainModule } from '@domain/offering-variants/offering-variants.module';
import { UomDomainModule } from '@domain/uom/uom.module';
import { Module } from '@nestjs/common';
import { OrgUomMeasuresService } from './measures/services/org-uom-measures.service';
import { UomMeasuresController } from './measures/uom-measures.controller';
import { OrgUomService } from './root/services/org-uom.service';
import { UomController } from './root/uom.controller';

@Module({
  imports: [UomDomainModule, OfferingVariantsDomainModule, ActivitiesDomainModule],
  controllers: [UomController, UomMeasuresController],
  providers: [OrgUomService, OrgUomMeasuresService],
  exports: [OrgUomService],
})
export class OrgUomModule {}
