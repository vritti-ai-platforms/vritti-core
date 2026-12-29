import { ActivitiesDomainModule } from '@domain/activities/activities.module';
import { ImportRulesDomainModule } from '@domain/import-rules/import-rules.module';
import { Module } from '@nestjs/common';
import { OrgImportChargesController } from './charges/import-charges.controller';
import { OrgImportChargesService } from './charges/services/org-import-charges.service';
import { OrgImportTariffsController } from './tariffs/import-tariffs.controller';
import { OrgImportTariffsService } from './tariffs/services/org-import-tariffs.service';
import { OrgImportValueRulesController } from './value-rules/import-value-rules.controller';
import { OrgImportValueRulesService } from './value-rules/services/org-import-value-rules.service';

@Module({
  imports: [ImportRulesDomainModule, ActivitiesDomainModule],
  controllers: [OrgImportChargesController, OrgImportTariffsController, OrgImportValueRulesController],
  providers: [OrgImportChargesService, OrgImportTariffsService, OrgImportValueRulesService],
})
export class OrgImportRulesModule {}
