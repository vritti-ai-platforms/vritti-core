import { CustomerBillingDomainModule } from '@domain/customer-billing/customer-billing.module';
import { Module } from '@nestjs/common';
import { IntercompanyBalancesRootController } from './root/intercompany-balances-root.controller';

@Module({
  imports: [CustomerBillingDomainModule],
  controllers: [IntercompanyBalancesRootController],
})
export class OrgIntercompanyBalancesModule {}
