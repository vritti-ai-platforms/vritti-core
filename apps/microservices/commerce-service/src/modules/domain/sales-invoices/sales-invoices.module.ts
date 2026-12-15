import { Module } from '@nestjs/common';
import { DocumentCountersDomainRepository } from './repositories/document-counters.repository';
import { SalesInvoiceLinesDomainRepository } from './repositories/sales-invoice-lines.repository';
import { SalesInvoicesDomainRepository } from './repositories/sales-invoices.repository';
import { TaxResolutionDomainRepository } from './repositories/tax-resolution.repository';
import { InvoiceNumbersDomainService } from './services/invoice-numbers.service';
import { SalesInvoicesDomainService } from './services/sales-invoices.service';
import { TaxResolutionDomainService } from './services/tax-resolution.service';

@Module({
  providers: [
    SalesInvoicesDomainRepository,
    SalesInvoiceLinesDomainRepository,
    TaxResolutionDomainRepository,
    DocumentCountersDomainRepository,
    SalesInvoicesDomainService,
    TaxResolutionDomainService,
    InvoiceNumbersDomainService,
  ],
  exports: [SalesInvoicesDomainService, TaxResolutionDomainService],
})
export class SalesInvoicesDomainModule {}
