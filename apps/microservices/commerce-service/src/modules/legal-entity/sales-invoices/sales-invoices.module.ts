import { SalesInvoicesDomainModule } from '@domain/sales-invoices/sales-invoices.module';
import { SupplierBillingDomainModule } from '@domain/supplier-billing/supplier-billing.module';
import { Module } from '@nestjs/common';
import { LeSalesInvoicesRootController } from './root/sales-invoices-root.controller';
import { LeSalesInvoiceSettlementsController } from './settlements/sales-invoice-settlements.controller';
import { SalesInvoiceSettlementsService } from './settlements/services/sales-invoice-settlements.service';

@Module({
  imports: [SalesInvoicesDomainModule, SupplierBillingDomainModule],
  controllers: [LeSalesInvoicesRootController, LeSalesInvoiceSettlementsController],
  providers: [SalesInvoiceSettlementsService],
})
export class LeSalesInvoicesModule {}
