import { AddCategoryPropertyDto } from '@commerce/categories/dto/request/add-category-property.dto';
import { CreateCategoryDto } from '@commerce/categories/dto/request/create-category.dto';
import { ReorderCategoriesDto } from '@commerce/categories/dto/request/reorder-categories.dto';
import { UpdateCategoryDto } from '@commerce/categories/dto/request/update-category.dto';
import type { CategoryChildrenTableResponseDto } from '@commerce/categories/dto/response/category-children-table-response.dto';
import type { CategoryCountResponseDto } from '@commerce/categories/dto/response/category-count-response.dto';
import type { CategoryItemTableResponseDto } from '@commerce/categories/dto/response/category-item-table-response.dto';
import type { CategoryPropertyResponseDto } from '@commerce/categories/dto/response/category-property-response.dto';
import type { CategoryResponseDto } from '@commerce/categories/dto/response/category-response.dto';
import type { CategoryTreeResponseDto } from '@commerce/categories/dto/response/category-tree-response.dto';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Logger,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthType, Require, UserId } from '@vritti/api-sdk/auth';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { ORG_CATEGORIES } from '@vritti/commerce-permissions/categories';
import { SessionTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import {
  ApiAddCategoryProperty,
  ApiCreateCategory,
  ApiDeleteCategory,
  ApiGetCategory,
  ApiGetCategoryItemsTable,
  ApiListCategoryProperties,
  ApiRemoveCategoryProperty,
  ApiUpdateCategory,
} from './docs/categories-gateway.docs';
import { CategoriesGatewayService } from './services/categories-gateway.service';

@ApiTags('Commerce - Categories')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(ORG_CATEGORIES.featureCode)
@Controller('org/categories')
export class CategoriesGatewayController {
  private readonly logger = new Logger(CategoriesGatewayController.name);

  constructor(private readonly categoriesGatewayService: CategoriesGatewayService) {}

  // Creates a new category
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(ORG_CATEGORIES.add)
  @ApiCreateCategory()
  async create(@Body() dto: CreateCategoryDto): Promise<CreateResponseDto<CategoryResponseDto>> {
    return this.categoriesGatewayService.create(dto);
  }

  // Attaches a property to a category
  @Post(':id/properties')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(ORG_CATEGORIES.properties.add)
  @ApiAddCategoryProperty()
  addProperty(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: AddCategoryPropertyDto,
  ): Promise<CreateResponseDto<{ id: string }>> {
    this.logger.log(`POST /commerce-api/org/categories/${id}/properties`);
    return this.categoriesGatewayService.addProperty(id, dto);
  }

  // Updates a category by ID
  @Patch(':id')
  @RequirePermission(ORG_CATEGORIES.edit)
  @ApiUpdateCategory()
  async update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateCategoryDto,
  ): Promise<CategoryResponseDto> {
    return this.categoriesGatewayService.update(id, dto);
  }

  // Reorders siblings under a parent category
  @Post('reorder')
  @RequirePermission(ORG_CATEGORIES.edit)
  reorder(@Body() dto: ReorderCategoriesDto): Promise<SuccessResponseDto> {
    this.logger.log('POST /commerce-api/org/categories/reorder');
    return this.categoriesGatewayService.reorder(dto);
  }

  // Returns a single category by ID
  @Get(':id')
  @RequirePermission(ORG_CATEGORIES.view)
  @ApiGetCategory()
  async findById(@Param('id', new ParseUUIDPipe()) id: string): Promise<CategoryResponseDto> {
    return this.categoriesGatewayService.findById(id);
  }

  // Returns paginated child categories for a given parent category
  @Get(':parentId/children/table')
  @RequirePermission(ORG_CATEGORIES.view)
  childrenTable(
    @Param('parentId', new ParseUUIDPipe()) parentId: string,
    @UserId() userId: string,
  ): Promise<CategoryChildrenTableResponseDto> {
    this.logger.log(`GET /commerce-api/org/categories/${parentId}/children/table`);
    return this.categoriesGatewayService.findChildrenForTable(userId, parentId);
  }

  // Returns paginated inventory items for a leaf category
  @Get(':id/items/table')
  @RequirePermission(ORG_CATEGORIES.view)
  @ApiGetCategoryItemsTable()
  itemsTable(
    @Param('id', new ParseUUIDPipe()) id: string,
    @UserId() userId: string,
  ): Promise<CategoryItemTableResponseDto> {
    this.logger.log(`GET /commerce-api/org/categories/${id}/items/table`);
    return this.categoriesGatewayService.findItemsForTable(userId, id);
  }

  // Returns total category count
  @Get('count')
  @RequirePermission(ORG_CATEGORIES.view)
  async count(): Promise<CategoryCountResponseDto> {
    this.logger.log('GET /commerce-api/org/categories/count');
    return this.categoriesGatewayService.count();
  }

  // Returns categories as a tree hierarchy for TreeView
  @Get('tree')
  @RequirePermission(ORG_CATEGORIES.view)
  async findTree(@Query('search') search?: string): Promise<CategoryTreeResponseDto[]> {
    this.logger.log('GET /commerce-api/org/categories/tree');
    return this.categoriesGatewayService.findTree(search);
  }

  // Returns the properties a category's offerings get, its own and those from the categories above it
  @Get(':id/properties')
  @RequirePermission(ORG_CATEGORIES.properties.view)
  @ApiListCategoryProperties()
  listProperties(@Param('id', new ParseUUIDPipe()) id: string): Promise<CategoryPropertyResponseDto[]> {
    this.logger.log(`GET /commerce-api/org/categories/${id}/properties`);
    return this.categoriesGatewayService.listProperties(id);
  }

  // Deletes a category by ID
  @Delete(':id')
  @RequirePermission(ORG_CATEGORIES.delete)
  @ApiDeleteCategory()
  async delete(@Param('id', new ParseUUIDPipe()) id: string): Promise<SuccessResponseDto> {
    return this.categoriesGatewayService.delete(id);
  }

  // Takes a property off a category
  @Delete(':id/properties/:categoryPropertyId')
  @RequirePermission(ORG_CATEGORIES.properties.delete)
  @ApiRemoveCategoryProperty()
  removeProperty(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('categoryPropertyId', new ParseUUIDPipe()) categoryPropertyId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/org/categories/${id}/properties/${categoryPropertyId}`);
    return this.categoriesGatewayService.removeProperty(id, categoryPropertyId);
  }
}
