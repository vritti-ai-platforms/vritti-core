import { Module } from '@nestjs/common';
import { SupplierPoEnrollmentSiteTermsDomainRepository } from './repositories/supplier-po-enrollment-site-terms.repository';
import { SupplierPoEnrollmentsDomainRepository } from './repositories/supplier-po-enrollments.repository';
import { SupplierPoEnrollmentsDomainService } from './services/supplier-po-enrollments.service';

@Module({
  providers: [
    SupplierPoEnrollmentsDomainService,
    SupplierPoEnrollmentsDomainRepository,
    SupplierPoEnrollmentSiteTermsDomainRepository,
  ],
  exports: [SupplierPoEnrollmentsDomainService],
})
export class SupplierPoEnrollmentsDomainModule {}
