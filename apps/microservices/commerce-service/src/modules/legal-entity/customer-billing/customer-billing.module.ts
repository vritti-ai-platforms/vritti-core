import { CustomerBillingDomainModule } from '@domain/customer-billing/customer-billing.module';
import { SupplierBillingDomainModule } from '@domain/supplier-billing/supplier-billing.module';
import { Module } from '@nestjs/common';
import { LeCustomerBillingRootController } from './root/customer-billing-root.controller';
import { LeCustomerBillingSettlementsController } from './settlements/customer-billing-settlements.controller';
import { CustomerBillingSettlementsService } from './settlements/services/customer-billing-settlements.service';

@Module({
  imports: [CustomerBillingDomainModule, SupplierBillingDomainModule],
  controllers: [LeCustomerBillingRootController, LeCustomerBillingSettlementsController],
  providers: [CustomerBillingSettlementsService],
})
export class LeCustomerBillingModule {}
