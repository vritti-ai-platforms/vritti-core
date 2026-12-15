import { SalesInvoicesDomainModule } from '@domain/sales-invoices/sales-invoices.module';
import { Module } from '@nestjs/common';
import { SalesInvoicesRootController } from './root/sales-invoices-root.controller';

@Module({
  imports: [SalesInvoicesDomainModule],
  controllers: [SalesInvoicesRootController],
})
export class SiteSalesInvoicesModule {}
