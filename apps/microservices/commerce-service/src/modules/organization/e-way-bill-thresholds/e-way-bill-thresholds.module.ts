import { EWayBillThresholdsDomainModule } from '@domain/e-way-bill-thresholds/e-way-bill-thresholds.module';
import { Module } from '@nestjs/common';
import { EWayBillThresholdsRootController } from './root/e-way-bill-thresholds-root.controller';

@Module({
  imports: [EWayBillThresholdsDomainModule],
  controllers: [EWayBillThresholdsRootController],
})
export class OrgEWayBillThresholdsModule {}
