import { SupplierPoEnrollmentsDomainModule } from '@domain/supplier-po-enrollments/supplier-po-enrollments.module';
import { SupplierQuotationsDomainModule } from '@domain/supplier-quotations/supplier-quotations.module';
import { SupplierTermsDomainModule } from '@domain/supplier-terms/supplier-terms.module';
import { SuppliersDomainModule } from '@domain/suppliers/suppliers.module';
import { Module } from '@nestjs/common';
import { PoSupplierQuotationsController } from './quotations/po-supplier-quotations.controller';
import { PoSupplierQuotationsService } from './quotations/services/po-supplier-quotations.service';
import { PoSuppliersController } from './root/po-suppliers.controller';
import { PoSuppliersService } from './root/services/po-suppliers.service';

@Module({
  imports: [
    SupplierPoEnrollmentsDomainModule,
    SupplierTermsDomainModule,
    SupplierQuotationsDomainModule,
    SuppliersDomainModule,
  ],
  controllers: [PoSuppliersController, PoSupplierQuotationsController],
  providers: [PoSuppliersService, PoSupplierQuotationsService],
})
export class PoSuppliersModule {}
