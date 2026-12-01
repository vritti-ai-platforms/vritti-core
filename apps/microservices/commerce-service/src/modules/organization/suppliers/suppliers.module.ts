import { InventoryItemsDomainModule } from '@domain/inventory-items/inventory-items.module';
import { SupplierItemsDomainModule } from '@domain/supplier-items/supplier-items.module';
import { SupplierLegalEntitiesDomainModule } from '@domain/supplier-legal-entities/supplier-legal-entities.module';
import { SupplierPurchasingOrgsDomainModule } from '@domain/supplier-purchasing-orgs/supplier-purchasing-orgs.module';
import { SupplierTermsDomainModule } from '@domain/supplier-terms/supplier-terms.module';
import { SuppliersDomainModule } from '@domain/suppliers/suppliers.module';
import { Module } from '@nestjs/common';
import { OrgSupplierItemsController } from './items/org-supplier-items.controller';
import { OrgSupplierItemsService } from './items/services/org-supplier-items.service';
import { OrgSupplierLegalEntitiesController } from './legal-entities/org-supplier-legal-entities.controller';
import { OrgSupplierPurchasingOrgsController } from './purchasing-orgs/org-supplier-purchasing-orgs.controller';
import { OrgSupplierPurchasingOrgsService } from './purchasing-orgs/services/org-supplier-purchasing-orgs.service';
import { OrgSuppliersController } from './root/org-suppliers.controller';

@Module({
  imports: [
    SuppliersDomainModule,
    SupplierItemsDomainModule,
    SupplierPurchasingOrgsDomainModule,
    SupplierLegalEntitiesDomainModule,
    SupplierTermsDomainModule,
    InventoryItemsDomainModule,
  ],
  controllers: [
    OrgSuppliersController,
    OrgSupplierItemsController,
    OrgSupplierPurchasingOrgsController,
    OrgSupplierLegalEntitiesController,
  ],
  providers: [OrgSupplierItemsService, OrgSupplierPurchasingOrgsService],
  exports: [OrgSupplierItemsService],
})
export class OrgSuppliersModule {}
