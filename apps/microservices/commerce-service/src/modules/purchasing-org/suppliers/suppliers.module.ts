import { SupplierPurchasingOrgsDomainModule } from '@domain/supplier-purchasing-orgs/supplier-purchasing-orgs.module';
import { SupplierTermsDomainModule } from '@domain/supplier-terms/supplier-terms.module';
import { Module } from '@nestjs/common';
import { PoSuppliersController } from './root/po-suppliers.controller';
import { PoSuppliersService } from './root/services/po-suppliers.service';

@Module({
  imports: [SupplierPurchasingOrgsDomainModule, SupplierTermsDomainModule],
  controllers: [PoSuppliersController],
  providers: [PoSuppliersService],
})
export class PoSuppliersModule {}
