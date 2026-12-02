import { Module } from '@nestjs/common';
import { SupplierLeEnrollmentsDomainRepository } from './repositories/supplier-le-enrollments.repository';
import { SupplierLeEnrollmentsDomainService } from './services/supplier-le-enrollments.service';

@Module({
  providers: [SupplierLeEnrollmentsDomainService, SupplierLeEnrollmentsDomainRepository],
  exports: [SupplierLeEnrollmentsDomainService],
})
export class SupplierLeEnrollmentsDomainModule {}
