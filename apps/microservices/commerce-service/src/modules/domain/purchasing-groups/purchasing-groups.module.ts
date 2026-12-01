import { Module } from '@nestjs/common';
import { PurchasingGroupsDomainRepository } from './repositories/purchasing-groups.repository';
import { PurchasingGroupsDomainService } from './services/purchasing-groups.service';

@Module({
  providers: [PurchasingGroupsDomainService, PurchasingGroupsDomainRepository],
  exports: [PurchasingGroupsDomainService, PurchasingGroupsDomainRepository],
})
export class PurchasingGroupsDomainModule {}
