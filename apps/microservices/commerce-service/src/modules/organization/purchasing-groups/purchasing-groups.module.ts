import { PurchasingGroupsDomainModule } from '@domain/purchasing-groups/purchasing-groups.module';
import { Module } from '@nestjs/common';
import { PurchasingGroupsRootController } from './root/purchasing-groups-root.controller';

@Module({
  imports: [PurchasingGroupsDomainModule],
  controllers: [PurchasingGroupsRootController],
})
export class OrgPurchasingGroupsModule {}
