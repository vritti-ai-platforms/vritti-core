import { Module } from '@nestjs/common';
import { PurchasingOrgSupplierSettingsDomainRepository } from './repositories/purchasing-org-supplier-settings.repository';
import { PurchasingOrgSupplierSettingsDomainService } from './services/purchasing-org-supplier-settings.service';

@Module({
  providers: [PurchasingOrgSupplierSettingsDomainService, PurchasingOrgSupplierSettingsDomainRepository],
  exports: [PurchasingOrgSupplierSettingsDomainService],
})
export class PurchasingOrgSupplierSettingsDomainModule {}
