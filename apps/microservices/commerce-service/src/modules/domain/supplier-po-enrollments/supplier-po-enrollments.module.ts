import { Module } from '@nestjs/common';
import { SupplierPoEnrollmentsDomainRepository } from './repositories/supplier-po-enrollments.repository';
import { SupplierPoEnrollmentsDomainService } from './services/supplier-po-enrollments.service';

@Module({
  providers: [SupplierPoEnrollmentsDomainService, SupplierPoEnrollmentsDomainRepository],
  exports: [SupplierPoEnrollmentsDomainService],
})
export class SupplierPoEnrollmentsDomainModule {}
