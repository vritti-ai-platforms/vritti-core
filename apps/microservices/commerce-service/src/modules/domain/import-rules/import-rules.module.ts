import { Module } from '@nestjs/common';
import { ImportChargesDomainRepository } from './repositories/import-charges.repository';
import { ImportTariffsDomainRepository } from './repositories/import-tariffs.repository';
import { ImportValueRulesDomainRepository } from './repositories/import-value-rules.repository';
import { ImportChargesDomainService } from './services/import-charges.service';
import { ImportTariffsDomainService } from './services/import-tariffs.service';
import { ImportValueRulesDomainService } from './services/import-value-rules.service';

@Module({
  providers: [
    ImportChargesDomainService,
    ImportTariffsDomainService,
    ImportValueRulesDomainService,
    ImportChargesDomainRepository,
    ImportTariffsDomainRepository,
    ImportValueRulesDomainRepository,
  ],
  exports: [ImportChargesDomainService, ImportTariffsDomainService, ImportValueRulesDomainService],
})
export class ImportRulesDomainModule {}
