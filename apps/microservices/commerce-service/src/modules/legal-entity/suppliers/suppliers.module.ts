import { SupplierItemsDomainModule } from '@domain/supplier-items/supplier-items.module';
import { SupplierLeEnrollmentsDomainModule } from '@domain/supplier-le-enrollments/supplier-le-enrollments.module';
import { SupplierPoEnrollmentsDomainModule } from '@domain/supplier-po-enrollments/supplier-po-enrollments.module';
import { Module } from '@nestjs/common';
import { LeSuppliersController } from './root/le-suppliers.controller';

@Module({
  imports: [SupplierLeEnrollmentsDomainModule, SupplierPoEnrollmentsDomainModule, SupplierItemsDomainModule],
  controllers: [LeSuppliersController],
})
export class LeSuppliersModule {}
