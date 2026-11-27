import { SupplierBillingDomainModule } from '@domain/supplier-billing/supplier-billing.module';
import { Module } from '@nestjs/common';
import { SiteSuppliersModule } from '@/modules/site/suppliers/suppliers.module';
import { LeSupplierBillingHoldsController } from './holds/supplier-billing-holds.controller';
import { LeSupplierBillingLinesController } from './lines/supplier-billing-lines.controller';
import { LeSupplierBillingRootController } from './root/supplier-billing-root.controller';

@Module({
  imports: [SiteSuppliersModule, SupplierBillingDomainModule],
  controllers: [LeSupplierBillingRootController, LeSupplierBillingLinesController, LeSupplierBillingHoldsController],
})
export class LeSupplierBillingModule {}
