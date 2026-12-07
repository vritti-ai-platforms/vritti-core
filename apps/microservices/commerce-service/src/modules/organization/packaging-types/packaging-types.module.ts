import { PackagingTypesDomainModule } from '@domain/packaging-types/packaging-types.module';
import { Module } from '@nestjs/common';
import { PackagingTypeItemsController } from './items/packaging-type-items.controller';
import { PackagingTypesRootController } from './root/packaging-types-root.controller';

@Module({
  imports: [PackagingTypesDomainModule],
  controllers: [PackagingTypesRootController, PackagingTypeItemsController],
})
export class OrgPackagingTypesModule {}
