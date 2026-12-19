import { Module } from '@nestjs/common';
import { CustomerBillingDomainRepository } from './repositories/customer-billing.repository';
import { CustomerBillingLinesDomainRepository } from './repositories/customer-billing-lines.repository';
import { CustomerBillingPaymentsDomainRepository } from './repositories/customer-billing-payments.repository';
import { DocumentCountersDomainRepository } from './repositories/document-counters.repository';
import { TaxResolutionDomainRepository } from './repositories/tax-resolution.repository';
import { CustomerBillingDomainService } from './services/customer-billing.service';
import { CustomerBillingPaymentsDomainService } from './services/customer-billing-payments.service';
import { InvoiceNumbersDomainService } from './services/invoice-numbers.service';
import { SalesCreditNotesDomainService } from './services/sales-credit-notes.service';
import { TaxResolutionDomainService } from './services/tax-resolution.service';

@Module({
  providers: [
    CustomerBillingDomainRepository,
    CustomerBillingLinesDomainRepository,
    CustomerBillingPaymentsDomainRepository,
    TaxResolutionDomainRepository,
    DocumentCountersDomainRepository,
    CustomerBillingDomainService,
    SalesCreditNotesDomainService,
    CustomerBillingPaymentsDomainService,
    TaxResolutionDomainService,
    InvoiceNumbersDomainService,
  ],
  exports: [
    CustomerBillingDomainService,
    SalesCreditNotesDomainService,
    CustomerBillingPaymentsDomainService,
    TaxResolutionDomainService,
  ],
})
export class CustomerBillingDomainModule {}
