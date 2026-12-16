import { Module } from '@nestjs/common';
import { DocumentCountersDomainRepository } from './repositories/document-counters.repository';
import { SalesInvoiceLinesDomainRepository } from './repositories/sales-invoice-lines.repository';
import { SalesInvoicePaymentsDomainRepository } from './repositories/sales-invoice-payments.repository';
import { SalesInvoicesDomainRepository } from './repositories/sales-invoices.repository';
import { TaxResolutionDomainRepository } from './repositories/tax-resolution.repository';
import { InvoiceNumbersDomainService } from './services/invoice-numbers.service';
import { SalesCreditNotesDomainService } from './services/sales-credit-notes.service';
import { SalesInvoicePaymentsDomainService } from './services/sales-invoice-payments.service';
import { SalesInvoicesDomainService } from './services/sales-invoices.service';
import { TaxResolutionDomainService } from './services/tax-resolution.service';

@Module({
  providers: [
    SalesInvoicesDomainRepository,
    SalesInvoiceLinesDomainRepository,
    SalesInvoicePaymentsDomainRepository,
    TaxResolutionDomainRepository,
    DocumentCountersDomainRepository,
    SalesInvoicesDomainService,
    SalesCreditNotesDomainService,
    SalesInvoicePaymentsDomainService,
    TaxResolutionDomainService,
    InvoiceNumbersDomainService,
  ],
  exports: [
    SalesInvoicesDomainService,
    SalesCreditNotesDomainService,
    SalesInvoicePaymentsDomainService,
    TaxResolutionDomainService,
  ],
})
export class SalesInvoicesDomainModule {}
