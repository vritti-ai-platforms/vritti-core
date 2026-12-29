import { Module } from '@nestjs/common';
import { CustomsDeclarationsDomainRepository } from './repositories/customs-declarations.repository';
import { ImportConsignmentCostsDomainRepository } from './repositories/import-consignment-costs.repository';
import { ImportConsignmentLinesDomainRepository } from './repositories/import-consignment-lines.repository';
import { ImportConsignmentsDomainRepository } from './repositories/import-consignments.repository';
import { ImportLandedCostsDomainRepository } from './repositories/import-landed-costs.repository';
import { ImportRuleSetsDomainRepository } from './repositories/import-rule-sets.repository';
import { CustomsDeclarationsDomainService } from './services/customs-declarations.service';
import { ImportConsignmentCostsDomainService } from './services/import-consignment-costs.service';
import { ImportConsignmentsDomainService } from './services/import-consignments.service';
import { ImportLandedCostsDomainService } from './services/import-landed-costs.service';
import { ImportWorkingsDomainService } from './services/import-workings.service';

@Module({
  providers: [
    ImportConsignmentsDomainService,
    ImportConsignmentCostsDomainService,
    CustomsDeclarationsDomainService,
    ImportWorkingsDomainService,
    ImportLandedCostsDomainService,
    ImportConsignmentsDomainRepository,
    ImportConsignmentLinesDomainRepository,
    ImportConsignmentCostsDomainRepository,
    CustomsDeclarationsDomainRepository,
    ImportLandedCostsDomainRepository,
    ImportRuleSetsDomainRepository,
  ],
  exports: [
    ImportConsignmentsDomainService,
    ImportConsignmentCostsDomainService,
    CustomsDeclarationsDomainService,
    ImportWorkingsDomainService,
    ImportLandedCostsDomainService,
  ],
})
export class ImportConsignmentsDomainModule {}
