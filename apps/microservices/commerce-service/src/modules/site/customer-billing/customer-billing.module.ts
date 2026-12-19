import { CustomerBillingDomainModule } from '@domain/customer-billing/customer-billing.module';
import { Module } from '@nestjs/common';
import { CustomerBillingRootController } from './root/customer-billing-root.controller';

@Module({
  imports: [CustomerBillingDomainModule],
  controllers: [CustomerBillingRootController],
})
export class SiteCustomerBillingModule {}
