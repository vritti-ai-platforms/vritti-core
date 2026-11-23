import { PurchasesDomainModule } from '@domain/purchases/purchases.module';
import { SitePurchasingSettingsDomainModule } from '@domain/site-purchasing-settings/site-purchasing-settings.module';
import { Module } from '@nestjs/common';
import { SitePurchasesModule } from '@/modules/site/purchases/purchases.module';
import { LePurchasesDirectReceiptsController } from './direct-receipts/purchases-direct-receipts.controller';
import { LePurchasesItemListController } from './item-list/purchases-item-list.controller';
import { LePurchasesItemsAllocationsController } from './items/allocations/purchases-items-allocations.controller';
import { LePurchasesItemsReleaseController } from './items/release/purchases-items-release.controller';
import { LePurchasesItemsController } from './items/root/purchases-items.controller';
import { LePurchasesQuotationsController } from './quotations/purchases-quotations.controller';
import { LePurchasesReceiveWithInvoicesController } from './receive-with-invoices/purchases-receive-with-invoices.controller';
import { LePurchasesRootController } from './root/purchases-root.controller';
import { LePurchasesSettingsController } from './settings/purchases-settings.controller';
import { LePurchasesSupplierInvoicesController } from './supplier-invoices/purchases-supplier-invoices.controller';
import { LePurchasesSuppliersController } from './suppliers/purchases-suppliers.controller';

@Module({
  imports: [SitePurchasesModule, PurchasesDomainModule, SitePurchasingSettingsDomainModule],
  controllers: [
    LePurchasesRootController,
    LePurchasesItemsController,
    LePurchasesItemsAllocationsController,
    LePurchasesItemsReleaseController,
    LePurchasesItemListController,
    LePurchasesQuotationsController,
    LePurchasesSuppliersController,
    LePurchasesDirectReceiptsController,
    LePurchasesSupplierInvoicesController,
    LePurchasesReceiveWithInvoicesController,
    LePurchasesSettingsController,
  ],
})
export class LePurchasesModule {}
