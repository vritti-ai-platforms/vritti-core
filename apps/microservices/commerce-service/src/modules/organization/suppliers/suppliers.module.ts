import { InventoryItemsDomainModule } from '@domain/inventory-items/inventory-items.module';
import { PartyRelationshipsDomainModule } from '@domain/party-relationships/party-relationships.module';
import { SupplierItemsDomainModule } from '@domain/supplier-items/supplier-items.module';
import { SupplierLegalEntitiesDomainModule } from '@domain/supplier-legal-entities/supplier-legal-entities.module';
import { SupplierPurchasingOrgsDomainModule } from '@domain/supplier-purchasing-orgs/supplier-purchasing-orgs.module';
import { SupplierTermsDomainModule } from '@domain/supplier-terms/supplier-terms.module';
import { SuppliersDomainModule } from '@domain/suppliers/suppliers.module';
import { Module } from '@nestjs/common';
import { OrgSupplierItemsController } from './items/org-supplier-items.controller';
import { OrgSupplierItemsService } from './items/services/org-supplier-items.service';
import { OrgSupplierLegalEntitiesController } from './legal-entities/org-supplier-legal-entities.controller';
import { OrgSupplierOrderContactsController } from './order-contacts/org-supplier-order-contacts.controller';
import { OrgSupplierOrderContactsService } from './order-contacts/services/org-supplier-order-contacts.service';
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
    PartyRelationshipsDomainModule,
  ],
  controllers: [
    OrgSuppliersController,
    OrgSupplierItemsController,
    OrgSupplierPurchasingOrgsController,
    OrgSupplierLegalEntitiesController,
    OrgSupplierOrderContactsController,
  ],
  providers: [OrgSupplierItemsService, OrgSupplierPurchasingOrgsService, OrgSupplierOrderContactsService],
  exports: [OrgSupplierItemsService],
})
export class OrgSuppliersModule {}
