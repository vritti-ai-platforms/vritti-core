import { Module } from '@nestjs/common';
import { InvoiceableGoodsReceiptsRepository } from './repositories/invoiceable-goods-receipts.repository';
import { SupplierBillingDomainRepository } from './repositories/supplier-billing.repository';
import { SupplierBillingCostingDomainRepository } from './repositories/supplier-billing-costing.repository';
import { SupplierBillingHoldsDomainRepository } from './repositories/supplier-billing-holds.repository';
import { SupplierBillingLinesDomainRepository } from './repositories/supplier-billing-lines.repository';
import { SupplierBillingDomainService } from './services/supplier-billing.service';
import { SupplierBillingCostingDomainService } from './services/supplier-billing-costing.service';
import { SupplierBillingHoldsDomainService } from './services/supplier-billing-holds.service';
import { SupplierBillingLinesDomainService } from './services/supplier-billing-lines.service';

@Module({
  providers: [
    SupplierBillingDomainService,
    SupplierBillingLinesDomainService,
    SupplierBillingHoldsDomainService,
    SupplierBillingCostingDomainService,
    SupplierBillingDomainRepository,
    SupplierBillingLinesDomainRepository,
    SupplierBillingHoldsDomainRepository,
    SupplierBillingCostingDomainRepository,
    InvoiceableGoodsReceiptsRepository,
  ],
  exports: [
    SupplierBillingDomainService,
    SupplierBillingLinesDomainService,
    SupplierBillingHoldsDomainService,
    SupplierBillingCostingDomainService,
    SupplierBillingDomainRepository,
    SupplierBillingLinesDomainRepository,
  ],
})
export class SupplierBillingDomainModule {}
