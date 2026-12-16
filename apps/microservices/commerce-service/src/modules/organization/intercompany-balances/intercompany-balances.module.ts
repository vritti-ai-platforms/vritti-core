import { SalesInvoicesDomainModule } from '@domain/sales-invoices/sales-invoices.module';
import { Module } from '@nestjs/common';
import { IntercompanyBalancesRootController } from './root/intercompany-balances-root.controller';

@Module({
  imports: [SalesInvoicesDomainModule],
  controllers: [IntercompanyBalancesRootController],
})
export class OrgIntercompanyBalancesModule {}
