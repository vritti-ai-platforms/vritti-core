import { InventoryItemLedgerDomainModule } from '@domain/inventory-item-ledger/inventory-item-ledger.module';
import { InventoryItemQuantsDomainModule } from '@domain/inventory-item-quants/inventory-item-quants.module';
import { InventoryItemSitesDomainModule } from '@domain/inventory-item-sites/inventory-item-sites.module';
import { LocationsDomainModule } from '@domain/locations/locations.module';
import { PaymentTermRulesDomainModule } from '@domain/payment-term-rules/payment-term-rules.module';
import { PaymentTermsDomainModule } from '@domain/payment-terms/payment-terms.module';
import { SalesInvoicesDomainModule } from '@domain/sales-invoices/sales-invoices.module';
import { StockTransfersDomainModule } from '@domain/stock-transfers/stock-transfers.module';
import { SupplierBillingDomainModule } from '@domain/supplier-billing/supplier-billing.module';
import { SuppliersDomainModule } from '@domain/suppliers/suppliers.module';
import { TransportDocumentRulesDomainModule } from '@domain/transport-document-rules/transport-document-rules.module';
import { UomConversionsDomainModule } from '@domain/uom-conversions/uom-conversions.module';
import { Module } from '@nestjs/common';
import { SitePurchaseOrderingModule } from '../purchase-ordering/purchase-ordering.module';
import { StockTransferCreditsService } from './credits/services/stock-transfer-credits.service';
import { StockTransferIssuesService } from './issues/services/stock-transfer-issues.service';
import { StockTransferIssuesController } from './issues/stock-transfer-issues.controller';
import { StockTransferItemsService } from './items/services/stock-transfer-items.service';
import { StockTransferItemsController } from './items/stock-transfer-items.controller';
import { StockTransferReceiptsService } from './receipts/services/stock-transfer-receipts.service';
import { StockTransferReceiptsController } from './receipts/stock-transfer-receipts.controller';
import { StockTransfersRootService } from './root/services/stock-transfers-root.service';
import { StockTransfersRootController } from './root/stock-transfers-root.controller';

@Module({
  imports: [
    StockTransfersDomainModule,
    SuppliersDomainModule,
    InventoryItemSitesDomainModule,
    UomConversionsDomainModule,
    InventoryItemQuantsDomainModule,
    InventoryItemLedgerDomainModule,
    LocationsDomainModule,
    TransportDocumentRulesDomainModule,
    SalesInvoicesDomainModule,
    PaymentTermsDomainModule,
    PaymentTermRulesDomainModule,
    SupplierBillingDomainModule,
    SitePurchaseOrderingModule,
  ],
  controllers: [
    StockTransfersRootController,
    StockTransferItemsController,
    StockTransferIssuesController,
    StockTransferReceiptsController,
  ],
  providers: [
    // Root
    StockTransfersRootService,
    // Items
    StockTransferItemsService,
    // Issues
    StockTransferIssuesService,
    // Receipts
    StockTransferReceiptsService,
    // Credits
    StockTransferCreditsService,
  ],
})
export class SiteStockTransfersModule {}
