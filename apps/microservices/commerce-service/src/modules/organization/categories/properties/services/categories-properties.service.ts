import type { CategoryPropertyDto } from '@domain/category-properties/dto/entity/category-property.dto';
import type { AddCategoryPropertyDto } from '@domain/category-properties/dto/request/add-category-property.dto';
import { CategoryPropertiesDomainService } from '@domain/category-properties/services/category-properties.service';
import { OfferingVariantsDomainService } from '@domain/offering-variants/services/offering-variants.service';
import { Injectable } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

@Injectable()
export class CategoriesPropertiesService {
  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly categoryProperties: CategoryPropertiesDomainService,
    private readonly variants: OfferingVariantsDomainService,
  ) {}

  // Attaches a property to a category and rebuilds the cached facets of the variants sold under it
  add(dto: AddCategoryPropertyDto): Promise<CreateResponseDto<{ id: string }>> {
    return this.database.runInTransaction(async () => {
      const result = await this.categoryProperties.add(dto);
      await this.variants.refreshFacetsUnderCategory(dto.categoryId);
      return result;
    });
  }

  // Returns the properties a category's offerings get, its own and those from the categories above it
  list(categoryId: string): Promise<CategoryPropertyDto[]> {
    return this.categoryProperties.list(categoryId);
  }

  // Takes a property off a category and rebuilds the cached facets of the variants sold under it
  remove(categoryId: string, id: string): Promise<SuccessResponseDto> {
    return this.database.runInTransaction(async () => {
      const result = await this.categoryProperties.remove(categoryId, id);
      await this.variants.refreshFacetsUnderCategory(categoryId);
      return result;
    });
  }
}
