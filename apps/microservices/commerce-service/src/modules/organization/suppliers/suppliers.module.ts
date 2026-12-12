import { InventoryItemsDomainModule } from '@domain/inventory-items/inventory-items.module';
import { PurchasingOrgSupplierSettingsDomainModule } from '@domain/purchasing-org-supplier-settings/purchasing-org-supplier-settings.module';
import { SupplierItemsDomainModule } from '@domain/supplier-items/supplier-items.module';
import { SupplierLeEnrollmentsDomainModule } from '@domain/supplier-le-enrollments/supplier-le-enrollments.module';
import { SupplierPoEnrollmentsDomainModule } from '@domain/supplier-po-enrollments/supplier-po-enrollments.module';
import { SupplierTermsDomainModule } from '@domain/supplier-terms/supplier-terms.module';
import { SuppliersDomainModule } from '@domain/suppliers/suppliers.module';
import { Module } from '@nestjs/common';
import { OrgSupplierItemsController } from './items/org-supplier-items.controller';
import { OrgSupplierItemsService } from './items/services/org-supplier-items.service';
import { OrgSupplierLeEnrollmentsController } from './le-enrollments/org-supplier-le-enrollments.controller';
import { OrgSupplierPoEnrollmentsController } from './po-enrollments/org-supplier-po-enrollments.controller';
import { OrgSupplierPoEnrollmentsService } from './po-enrollments/services/org-supplier-po-enrollments.service';
import { OrgSuppliersController } from './root/org-suppliers.controller';
import { OrgSupplierSettingsController } from './settings/org-supplier-settings.controller';

@Module({
  imports: [
    SuppliersDomainModule,
    SupplierItemsDomainModule,
    SupplierPoEnrollmentsDomainModule,
    SupplierLeEnrollmentsDomainModule,
    SupplierTermsDomainModule,
    InventoryItemsDomainModule,
    PurchasingOrgSupplierSettingsDomainModule,
  ],
  controllers: [
    OrgSuppliersController,
    OrgSupplierItemsController,
    OrgSupplierPoEnrollmentsController,
    OrgSupplierLeEnrollmentsController,
    OrgSupplierSettingsController,
  ],
  providers: [OrgSupplierItemsService, OrgSupplierPoEnrollmentsService],
  exports: [OrgSupplierItemsService],
})
export class OrgSuppliersModule {}
