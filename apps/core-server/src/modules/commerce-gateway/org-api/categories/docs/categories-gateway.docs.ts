import { AddCategoryPropertyDto } from '@commerce/categories/dto/request/add-category-property.dto';
import { CreateCategoryDto } from '@commerce/categories/dto/request/create-category.dto';
import { UpdateCategoryDto } from '@commerce/categories/dto/request/update-category.dto';
import { CategoryItemTableResponseDto } from '@commerce/categories/dto/response/category-item-table-response.dto';
import { CategoryPropertyResponseDto } from '@commerce/categories/dto/response/category-property-response.dto';
import { CategoryResponseDto } from '@commerce/categories/dto/response/category-response.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { SuccessResponseDto } from '@vritti/api-sdk/responses';

export function ApiCreateCategory() {
  return applyDecorators(
    ApiOperation({
      summary: 'Create a category',
      description: 'Creates a new category for the sites. organizationId is resolved from the authenticated user.',
    }),
    ApiBody({ type: CreateCategoryDto }),
    ApiResponse({ status: 201, description: 'Category created successfully.', type: CategoryResponseDto }),
    ApiResponse({ status: 400, description: 'Invalid input data.' }),
    ApiResponse({ status: 401, description: 'Unauthorized.' }),
  );
}

export function ApiGetCategoryItemsTable() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get inventory items for a leaf category',
      description:
        'Returns paginated inventory items linked to a CATEGORY-role (leaf) category, using Redis table state.',
    }),
    ApiParam({ name: 'id', description: 'Category ID' }),
    ApiResponse({
      status: 200,
      description: 'Category items retrieved successfully.',
      type: CategoryItemTableResponseDto,
    }),
    ApiResponse({ status: 401, description: 'Unauthorized.' }),
  );
}

export function ApiGetCategory() {
  return applyDecorators(
    ApiOperation({ summary: 'Get a category by ID' }),
    ApiParam({ name: 'id', description: 'Category ID' }),
    ApiResponse({ status: 200, description: 'Category retrieved successfully.', type: CategoryResponseDto }),
    ApiResponse({ status: 404, description: 'Category not found.' }),
    ApiResponse({ status: 401, description: 'Unauthorized.' }),
  );
}

export function ApiUpdateCategory() {
  return applyDecorators(
    ApiOperation({ summary: 'Update a category' }),
    ApiParam({ name: 'id', description: 'Category ID' }),
    ApiBody({ type: UpdateCategoryDto }),
    ApiResponse({ status: 200, description: 'Category updated successfully.', type: CategoryResponseDto }),
    ApiResponse({ status: 404, description: 'Category not found.' }),
    ApiResponse({ status: 401, description: 'Unauthorized.' }),
  );
}

export function ApiDeleteCategory() {
  return applyDecorators(
    ApiOperation({ summary: 'Delete a category' }),
    ApiParam({ name: 'id', description: 'Category ID' }),
    ApiResponse({ status: 200, description: 'Category deleted successfully.', type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Category not found.' }),
    ApiResponse({ status: 401, description: 'Unauthorized.' }),
  );
}

export function ApiAddCategoryProperty() {
  return applyDecorators(
    ApiOperation({
      summary: 'Attach a property to a category',
      description:
        'Every offering in the category and in the categories below it gets the property as a field to fill. Nothing is copied to the offerings; they read it through their category.',
    }),
    ApiParam({ name: 'id', description: 'Category ID' }),
    ApiBody({ type: AddCategoryPropertyDto }),
    ApiResponse({ status: 201, description: 'Property attached.' }),
    ApiResponse({
      status: 409,
      description: 'The category already has the property, itself or from a category above it.',
    }),
  );
}

export function ApiListCategoryProperties() {
  return applyDecorators(
    ApiOperation({
      summary: 'List a category’s properties',
      description: 'The properties the category’s offerings get: those of the categories above it first, then its own.',
    }),
    ApiParam({ name: 'id', description: 'Category ID' }),
    ApiResponse({ status: 200, type: [CategoryPropertyResponseDto] }),
    ApiResponse({ status: 404, description: 'Category not found.' }),
  );
}

export function ApiRemoveCategoryProperty() {
  return applyDecorators(
    ApiOperation({
      summary: 'Take a property off a category',
      description:
        'Removes the property from the category’s offerings. The values they hold stay stored and are shown again if the property is attached again.',
    }),
    ApiParam({ name: 'id', description: 'Category ID' }),
    ApiParam({ name: 'categoryPropertyId', description: 'The attachment to remove' }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'The property is not attached to this category.' }),
  );
}
