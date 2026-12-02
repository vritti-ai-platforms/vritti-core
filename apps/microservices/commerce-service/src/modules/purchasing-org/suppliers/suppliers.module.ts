import { SupplierPoEnrollmentsDomainModule } from '@domain/supplier-po-enrollments/supplier-po-enrollments.module';
import { SupplierTermsDomainModule } from '@domain/supplier-terms/supplier-terms.module';
import { Module } from '@nestjs/common';
import { PoSuppliersController } from './root/po-suppliers.controller';
import { PoSuppliersService } from './root/services/po-suppliers.service';

@Module({
  imports: [SupplierPoEnrollmentsDomainModule, SupplierTermsDomainModule],
  controllers: [PoSuppliersController],
  providers: [PoSuppliersService],
})
export class PoSuppliersModule {}
