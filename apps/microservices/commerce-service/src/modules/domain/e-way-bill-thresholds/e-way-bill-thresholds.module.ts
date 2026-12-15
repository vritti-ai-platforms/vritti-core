import { Module } from '@nestjs/common';
import { EWayBillThresholdsDomainRepository } from './repositories/e-way-bill-thresholds.repository';
import { EWayBillThresholdsDomainService } from './services/e-way-bill-thresholds.service';

@Module({
  providers: [EWayBillThresholdsDomainRepository, EWayBillThresholdsDomainService],
  exports: [EWayBillThresholdsDomainService],
})
export class EWayBillThresholdsDomainModule {}
