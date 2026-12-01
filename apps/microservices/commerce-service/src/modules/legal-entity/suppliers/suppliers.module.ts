import { SupplierItemsDomainModule } from '@domain/supplier-items/supplier-items.module';
import { SupplierLegalEntitiesDomainModule } from '@domain/supplier-legal-entities/supplier-legal-entities.module';
import { SupplierPurchasingOrgsDomainModule } from '@domain/supplier-purchasing-orgs/supplier-purchasing-orgs.module';
import { Module } from '@nestjs/common';
import { LeSuppliersController } from './root/le-suppliers.controller';

@Module({
  imports: [SupplierLegalEntitiesDomainModule, SupplierPurchasingOrgsDomainModule, SupplierItemsDomainModule],
  controllers: [LeSuppliersController],
})
export class LeSuppliersModule {}
