import { InventoryItemsDomainModule } from '@domain/inventory-items/inventory-items.module';
import { PartyRelationshipsDomainModule } from '@domain/party-relationships/party-relationships.module';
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
import { OrgSupplierOrderContactsController } from './order-contacts/org-supplier-order-contacts.controller';
import { OrgSupplierOrderContactsService } from './order-contacts/services/org-supplier-order-contacts.service';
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
    PartyRelationshipsDomainModule,
    PurchasingOrgSupplierSettingsDomainModule,
  ],
  controllers: [
    OrgSuppliersController,
    OrgSupplierItemsController,
    OrgSupplierPoEnrollmentsController,
    OrgSupplierLeEnrollmentsController,
    OrgSupplierOrderContactsController,
    OrgSupplierSettingsController,
  ],
  providers: [OrgSupplierItemsService, OrgSupplierPoEnrollmentsService, OrgSupplierOrderContactsService],
  exports: [OrgSupplierItemsService],
})
export class OrgSuppliersModule {}
