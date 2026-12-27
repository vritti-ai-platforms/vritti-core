import { Module } from '@nestjs/common';
import { ValuationRunItemsDomainRepository } from './repositories/valuation-run-items.repository';
import { ValuationRunsDomainRepository } from './repositories/valuation-runs.repository';
import { ValuationSettingsDomainRepository } from './repositories/valuation-settings.repository';
import { ValuationRunsDomainService } from './services/valuation-runs.service';
import { ValuationSettingsDomainService } from './services/valuation-settings.service';

@Module({
  providers: [
    ValuationSettingsDomainService,
    ValuationRunsDomainService,
    ValuationSettingsDomainRepository,
    ValuationRunsDomainRepository,
    ValuationRunItemsDomainRepository,
  ],
  exports: [ValuationSettingsDomainService, ValuationRunsDomainService],
})
export class StockValuationDomainModule {}
