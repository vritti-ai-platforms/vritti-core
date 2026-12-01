import { Module } from '@nestjs/common';
import { SiteSupplierSelectRepository } from './repositories/site-supplier-select.repository';
import { SupplierTermsDomainRepository } from './repositories/supplier-terms.repository';
import { SupplierTermsDomainService } from './services/supplier-terms.service';

@Module({
  providers: [SupplierTermsDomainService, SupplierTermsDomainRepository, SiteSupplierSelectRepository],
  exports: [SupplierTermsDomainService],
})
export class SupplierTermsDomainModule {}
