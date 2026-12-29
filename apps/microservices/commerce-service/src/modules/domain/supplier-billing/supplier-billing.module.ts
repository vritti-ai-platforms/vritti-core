import { Module } from '@nestjs/common';
import { InvoiceableGoodsReceiptsRepository } from './repositories/invoiceable-goods-receipts.repository';
import { InvoiceableImportsRepository } from './repositories/invoiceable-imports.repository';
import { SupplierBillingDomainRepository } from './repositories/supplier-billing.repository';
import { SupplierBillingCostingDomainRepository } from './repositories/supplier-billing-costing.repository';
import { SupplierBillingHoldsDomainRepository } from './repositories/supplier-billing-holds.repository';
import { SupplierBillingLinesDomainRepository } from './repositories/supplier-billing-lines.repository';
import { SupplierBillingPaymentsDomainRepository } from './repositories/supplier-billing-payments.repository';
import { SupplierBillingDomainService } from './services/supplier-billing.service';
import { SupplierBillingCostingDomainService } from './services/supplier-billing-costing.service';
import { SupplierBillingHoldsDomainService } from './services/supplier-billing-holds.service';
import { SupplierBillingLinesDomainService } from './services/supplier-billing-lines.service';
import { SupplierBillingPaymentsDomainService } from './services/supplier-billing-payments.service';

@Module({
  providers: [
    SupplierBillingDomainService,
    SupplierBillingLinesDomainService,
    SupplierBillingHoldsDomainService,
    SupplierBillingCostingDomainService,
    SupplierBillingPaymentsDomainService,
    SupplierBillingDomainRepository,
    SupplierBillingLinesDomainRepository,
    SupplierBillingHoldsDomainRepository,
    SupplierBillingCostingDomainRepository,
    SupplierBillingPaymentsDomainRepository,
    InvoiceableGoodsReceiptsRepository,
    InvoiceableImportsRepository,
  ],
  exports: [
    SupplierBillingDomainService,
    SupplierBillingLinesDomainService,
    SupplierBillingHoldsDomainService,
    SupplierBillingCostingDomainService,
    SupplierBillingPaymentsDomainService,
    SupplierBillingDomainRepository,
    SupplierBillingLinesDomainRepository,
  ],
})
export class SupplierBillingDomainModule {}
