import { Module } from '@nestjs/common';
import { CustomerBillingDomainRepository } from './repositories/customer-billing.repository';
import { CustomerBillingLinesDomainRepository } from './repositories/customer-billing-lines.repository';
import { CustomerBillingPaymentsDomainRepository } from './repositories/customer-billing-payments.repository';
import { DocumentCountersDomainRepository } from './repositories/document-counters.repository';
import { CustomerBillingDomainService } from './services/customer-billing.service';
import { CustomerBillingPaymentsDomainService } from './services/customer-billing-payments.service';
import { InvoiceNumbersDomainService } from './services/invoice-numbers.service';
import { SalesCreditNotesDomainService } from './services/sales-credit-notes.service';

@Module({
  providers: [
    CustomerBillingDomainRepository,
    CustomerBillingLinesDomainRepository,
    CustomerBillingPaymentsDomainRepository,
    DocumentCountersDomainRepository,
    CustomerBillingDomainService,
    SalesCreditNotesDomainService,
    CustomerBillingPaymentsDomainService,
    InvoiceNumbersDomainService,
  ],
  exports: [CustomerBillingDomainService, SalesCreditNotesDomainService, CustomerBillingPaymentsDomainService],
})
export class CustomerBillingDomainModule {}
