import { ActivitiesDomainModule } from '@domain/activities/activities.module';
import { TaxGroupsDomainModule } from '@domain/tax-groups/tax-groups.module';
import { Module } from '@nestjs/common';
import { OrgTaxClassesModule } from '@/modules/organization/tax-classes/tax-classes.module';
import { TaxGroupsClassesController } from './classes/tax-groups-classes.controller';
import { OrgTaxGroupRatesService } from './rates/services/org-tax-group-rates.service';
import { TaxGroupsRatesController } from './rates/tax-groups-rates.controller';
import { OrgTaxGroupsService } from './root/services/org-tax-groups.service';
import { TaxGroupsRootController } from './root/tax-groups-root.controller';

@Module({
  imports: [TaxGroupsDomainModule, ActivitiesDomainModule, OrgTaxClassesModule],
  controllers: [TaxGroupsRootController, TaxGroupsRatesController, TaxGroupsClassesController],
  providers: [OrgTaxGroupsService, OrgTaxGroupRatesService],
})
export class OrgTaxGroupsModule {}
