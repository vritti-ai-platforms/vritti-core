import { Module } from '@nestjs/common';
import { PackagingTypeItemsDomainRepository } from './repositories/packaging-type-items.repository';
import { PackagingTypesDomainRepository } from './repositories/packaging-types.repository';
import { PackagingTypeItemsDomainService } from './services/packaging-type-items.service';
import { PackagingTypesDomainService } from './services/packaging-types.service';

@Module({
  providers: [
    PackagingTypesDomainService,
    PackagingTypeItemsDomainService,
    PackagingTypesDomainRepository,
    PackagingTypeItemsDomainRepository,
  ],
  exports: [PackagingTypesDomainService, PackagingTypeItemsDomainService],
})
export class PackagingTypesDomainModule {}
