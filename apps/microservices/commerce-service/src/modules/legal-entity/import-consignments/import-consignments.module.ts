import { ActivitiesDomainModule } from '@domain/activities/activities.module';
import { ExchangeRatesDomainModule } from '@domain/exchange-rates/exchange-rates.module';
import { ImportConsignmentsDomainModule } from '@domain/import-consignments/import-consignments.module';
import { Module } from '@nestjs/common';
import { SiteImportLandingModule } from '@/modules/site/import-landing/import-landing.module';
import { LeImportCostsController } from './costs/import-costs.controller';
import { ImportCostsService } from './costs/services/import-costs.service';
import { LeCustomsDeclarationsController } from './declarations/customs-declarations.controller';
import { CustomsDeclarationsService } from './declarations/services/customs-declarations.service';
import { LeImportConsignmentsController } from './root/import-consignments.controller';
import { ImportConsignmentsService } from './root/services/import-consignments.service';

@Module({
  imports: [ImportConsignmentsDomainModule, ExchangeRatesDomainModule, ActivitiesDomainModule, SiteImportLandingModule],
  controllers: [LeImportConsignmentsController, LeImportCostsController, LeCustomsDeclarationsController],
  providers: [ImportConsignmentsService, ImportCostsService, CustomsDeclarationsService],
})
export class LeImportConsignmentsModule {}
