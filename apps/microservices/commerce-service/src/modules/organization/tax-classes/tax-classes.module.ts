import { ActivitiesDomainModule } from '@domain/activities/activities.module';
import { TaxClassesDomainModule } from '@domain/tax-classes/tax-classes.module';
import { TaxGroupsDomainModule } from '@domain/tax-groups/tax-groups.module';
import { Module } from '@nestjs/common';
import { OrgTaxClassGroupsService } from './groups/services/org-tax-class-groups.service';
import { TaxClassesGroupsController } from './groups/tax-classes-groups.controller';
import { OrgTaxClassesService } from './services/org-tax-classes.service';
import { TaxClassesController } from './tax-classes.controller';

@Module({
  imports: [TaxClassesDomainModule, TaxGroupsDomainModule, ActivitiesDomainModule],
  controllers: [TaxClassesController, TaxClassesGroupsController],
  providers: [OrgTaxClassesService, OrgTaxClassGroupsService],
  // The tax groups' pages map classes too, recording on the class through the same service
  exports: [OrgTaxClassGroupsService],
})
export class OrgTaxClassesModule {}
