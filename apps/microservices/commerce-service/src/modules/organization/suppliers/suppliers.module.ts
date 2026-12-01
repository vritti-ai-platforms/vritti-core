import { InventoryItemsDomainModule } from '@domain/inventory-items/inventory-items.module';
import { SupplierItemsDomainModule } from '@domain/supplier-items/supplier-items.module';
import { SuppliersDomainModule } from '@domain/suppliers/suppliers.module';
import { Module } from '@nestjs/common';
import { OrgSupplierItemsController } from './items/org-supplier-items.controller';
import { OrgSupplierItemsService } from './items/services/org-supplier-items.service';
import { OrgSuppliersController } from './root/org-suppliers.controller';

@Module({
  imports: [SuppliersDomainModule, SupplierItemsDomainModule, InventoryItemsDomainModule],
  controllers: [OrgSuppliersController, OrgSupplierItemsController],
  providers: [OrgSupplierItemsService],
  exports: [OrgSupplierItemsService],
})
export class OrgSuppliersModule {}
