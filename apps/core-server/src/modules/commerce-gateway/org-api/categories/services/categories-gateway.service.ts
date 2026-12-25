import type { AddCategoryPropertyDto } from '@commerce/categories/dto/request/add-category-property.dto';
import type { CreateCategoryDto } from '@commerce/categories/dto/request/create-category.dto';
import type { ReorderCategoriesDto } from '@commerce/categories/dto/request/reorder-categories.dto';
import type { UpdateCategoryDto } from '@commerce/categories/dto/request/update-category.dto';
import type { CategoryChildrenTableResponseDto } from '@commerce/categories/dto/response/category-children-table-response.dto';
import type { CategoryCountResponseDto } from '@commerce/categories/dto/response/category-count-response.dto';
import type { CategoryItemResponseDto } from '@commerce/categories/dto/response/category-item-response.dto';
import type { CategoryItemTableResponseDto } from '@commerce/categories/dto/response/category-item-table-response.dto';
import type { CategoryPropertyResponseDto } from '@commerce/categories/dto/response/category-property-response.dto';
import type { CategoryResponseDto } from '@commerce/categories/dto/response/category-response.dto';
import type { CategoryTreeResponseDto } from '@commerce/categories/dto/response/category-tree-response.dto';
import { Injectable, Logger } from '@nestjs/common';
import { TableStateService } from '@vritti/api-sdk/data-table';
import { NatsClientService } from '@vritti/api-sdk/nats';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

@Injectable()
export class CategoriesGatewayService {
  private readonly logger = new Logger(CategoriesGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly tableStateService: TableStateService,
  ) {}

  // Creates a new category
  async create(dto: CreateCategoryDto): Promise<CreateResponseDto<CategoryResponseDto>> {
    this.logger.log(`categories.create — name: ${dto.name}`);
    return this.nats.send('commerce', 'org.categories.create', dto);
  }

  // Attaches a property to a category
  addProperty(categoryId: string, dto: AddCategoryPropertyDto): Promise<CreateResponseDto<{ id: string }>> {
    this.logger.log(`org.categories.properties.add — categoryId: ${categoryId}, propertyId: ${dto.propertyId}`);
    return this.nats.send('commerce', 'org.categories.properties.add', { categoryId, propertyId: dto.propertyId });
  }

  // Updates a category by ID
  async update(id: string, dto: UpdateCategoryDto): Promise<CategoryResponseDto> {
    this.logger.log(`categories.update — id: ${id}`);
    return this.nats.send('commerce', 'org.categories.update', { id, ...dto });
  }

  // Reorders sibling categories under a parent
  async reorder(dto: ReorderCategoriesDto): Promise<SuccessResponseDto> {
    this.logger.log('categories.reorder');
    return this.nats.send('commerce', 'org.categories.reorder', dto);
  }

  // Finds a category by ID
  async findById(id: string): Promise<CategoryResponseDto> {
    this.logger.log(`categories.findById — id: ${id}`);
    return this.nats.send('commerce', 'org.categories.findById', { id });
  }

  // Returns paginated child categories for a given parent ID
  async findChildrenForTable(userId: string, parentId: string): Promise<CategoryChildrenTableResponseDto> {
    this.logger.log(`categories.childrenTable — parentId: ${parentId}`);
    const slug = `categories-children-${parentId}`;
    const { state, activeViewId } = await this.tableStateService.getTableState(userId, slug);
    const { result, count } = await this.nats.send<{ result: CategoryResponseDto[]; count: number }>(
      'commerce',
      'org.categories.childrenTable',
      { parentId, ...state },
    );

    return { result, count, state, activeViewId };
  }

  // Returns paginated inventory items for a leaf category (Redis-backed table state)
  async findItemsForTable(userId: string, categoryId: string): Promise<CategoryItemTableResponseDto> {
    this.logger.log(`categories.itemsTable — categoryId: ${categoryId}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(userId, `category-${categoryId}-items`);
    const { result, count } = await this.nats.send<{ result: CategoryItemResponseDto[]; count: number }>(
      'commerce',
      'org.categories.itemsTable',
      { categoryId, ...state },
    );

    return { result, count, state, activeViewId };
  }

  // Returns total category count
  async count(): Promise<CategoryCountResponseDto> {
    this.logger.log('categories.count');
    return this.nats.send('commerce', 'org.categories.count', {});
  }

  // Returns categories as tree hierarchy
  async findTree(search?: string): Promise<CategoryTreeResponseDto[]> {
    this.logger.log('categories.tree');
    return this.nats.send('commerce', 'org.categories.tree', { search });
  }

  // Returns the properties a category's offerings get, its own and those from the categories above it
  listProperties(categoryId: string): Promise<CategoryPropertyResponseDto[]> {
    this.logger.log(`org.categories.properties.list — categoryId: ${categoryId}`);
    return this.nats.send('commerce', 'org.categories.properties.list', { categoryId });
  }

  // Deletes a category by ID
  async delete(id: string): Promise<{ success: boolean; message: string }> {
    this.logger.log(`categories.delete — id: ${id}`);
    return this.nats.send('commerce', 'org.categories.delete', { id });
  }

  // Takes a property off a category
  removeProperty(categoryId: string, id: string): Promise<SuccessResponseDto> {
    this.logger.log(`org.categories.properties.remove — categoryId: ${categoryId}, id: ${id}`);
    return this.nats.send('commerce', 'org.categories.properties.remove', { categoryId, id });
  }
}
