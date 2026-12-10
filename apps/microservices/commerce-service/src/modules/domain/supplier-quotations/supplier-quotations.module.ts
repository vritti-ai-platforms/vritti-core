import { Module } from '@nestjs/common';
import { SupplierQuotationPostingChangesDomainRepository } from './repositories/supplier-quotation-posting-changes.repository';
import { SupplierQuotationsDomainRepository } from './repositories/supplier-quotations.repository';
import { SupplierQuotationsDomainService } from './services/supplier-quotations.service';

@Module({
  providers: [
    SupplierQuotationsDomainService,
    SupplierQuotationsDomainRepository,
    SupplierQuotationPostingChangesDomainRepository,
  ],
  exports: [SupplierQuotationsDomainService],
})
export class SupplierQuotationsDomainModule {}
