import { CategoriesDomainModule } from '@domain/categories/categories.module';
import { CategoryPropertiesDomainModule } from '@domain/category-properties/category-properties.module';
import { InventoryItemsDomainModule } from '@domain/inventory-items/inventory-items.module';
import { OfferingVariantsDomainModule } from '@domain/offering-variants/offering-variants.module';
import { Module } from '@nestjs/common';
import { CategoriesItemsController } from './items/categories-items.controller';
import { CategoriesItemsService } from './items/services/categories-items.service';
import { CategoriesPropertiesController } from './properties/categories-properties.controller';
import { CategoriesPropertiesService } from './properties/services/categories-properties.service';
import { CategoriesRootController } from './root/categories-root.controller';

@Module({
  imports: [
    CategoriesDomainModule,
    CategoryPropertiesDomainModule,
    InventoryItemsDomainModule,
    OfferingVariantsDomainModule,
  ],
  controllers: [CategoriesRootController, CategoriesItemsController, CategoriesPropertiesController],
  providers: [CategoriesItemsService, CategoriesPropertiesService],
})
export class OrgCategoriesModule {}
