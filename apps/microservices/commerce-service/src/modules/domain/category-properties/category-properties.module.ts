import { Module } from '@nestjs/common';
import { CategoryPropertiesDomainRepository } from './repositories/category-properties.repository';
import { CategoryPropertiesDomainService } from './services/category-properties.service';

@Module({
  providers: [CategoryPropertiesDomainService, CategoryPropertiesDomainRepository],
  exports: [CategoryPropertiesDomainService, CategoryPropertiesDomainRepository],
})
export class CategoryPropertiesDomainModule {}
