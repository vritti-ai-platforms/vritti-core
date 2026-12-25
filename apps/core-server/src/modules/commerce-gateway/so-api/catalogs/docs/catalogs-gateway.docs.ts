import { CreateCatalogDto, SetCatalogActiveDto, UpdateCatalogDto } from '@commerce/catalogs/dto/request/catalog.dto';
import {
  AddCatalogCategoryListingsDto,
  AddCatalogListingsDto,
  BulkRemoveCatalogListingsDto,
  SetCatalogListingActiveDto,
  SetCatalogListingDeliveringSiteDto,
} from '@commerce/catalogs/dto/request/catalog-listing.dto';
import {
  CreateCatalogPriceRecordDto,
  UpdateCatalogPriceRecordDto,
} from '@commerce/catalogs/dto/request/catalog-price-record.dto';
import { AddPriceListMemberDto } from '@commerce/catalogs/dto/request/price-list-member.dto';
import { CatalogListingTableResponseDto } from '@commerce/catalogs/dto/response/catalog-listing-table-response.dto';
import { CatalogPriceRecordResponseDto } from '@commerce/catalogs/dto/response/catalog-price-record-response.dto';
import { CatalogPriceRecordTableResponseDto } from '@commerce/catalogs/dto/response/catalog-price-record-table-response.dto';
import { CatalogResponseDto } from '@commerce/catalogs/dto/response/catalog-response.dto';
import { CatalogTableResponseDto } from '@commerce/catalogs/dto/response/catalog-table-response.dto';
import { PriceListMemberTableResponseDto } from '@commerce/catalogs/dto/response/price-list-member-table-response.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';

export function ApiCreateCatalog() {
  return applyDecorators(
    ApiOperation({ summary: 'Create a catalog' }),
    ApiBody({ type: CreateCatalogDto }),
    ApiResponse({ status: 201, description: 'Created.' }),
    ApiResponse({ status: 400, description: 'Invalid input.' }),
  );
}

export function ApiAddListings() {
  return applyDecorators(
    ApiOperation({ summary: 'List variants in a catalog' }),
    ApiParam({ name: 'id', description: 'Catalog ID' }),
    ApiBody({ type: AddCatalogListingsDto }),
    ApiResponse({ status: 200, description: 'Done.' }),
    ApiResponse({ status: 400, description: 'Invalid input.' }),
    ApiResponse({ status: 404, description: 'Not found.' }),
  );
}

export function ApiAddCategoryListings() {
  return applyDecorators(
    ApiOperation({ summary: 'List every active variant of a category' }),
    ApiParam({ name: 'id', description: 'Catalog ID' }),
    ApiBody({ type: AddCatalogCategoryListingsDto }),
    ApiResponse({ status: 200, description: 'Done.' }),
    ApiResponse({ status: 400, description: 'Invalid input.' }),
    ApiResponse({ status: 404, description: 'Not found.' }),
  );
}

export function ApiAddAllListings() {
  return applyDecorators(
    ApiOperation({ summary: 'List every active variant of the organization' }),
    ApiParam({ name: 'id', description: 'Catalog ID' }),
    ApiResponse({ status: 200, description: 'Done.' }),
    ApiResponse({ status: 404, description: 'Not found.' }),
  );
}

export function ApiCreatePriceRecord() {
  return applyDecorators(
    ApiOperation({ summary: 'Add a price record' }),
    ApiParam({ name: 'id', description: 'Catalog ID' }),
    ApiBody({ type: CreateCatalogPriceRecordDto }),
    ApiResponse({ status: 201, description: 'Created.' }),
    ApiResponse({ status: 400, description: 'Invalid input.' }),
    ApiResponse({ status: 404, description: 'Not found.' }),
  );
}

export function ApiAddPriceListMember() {
  return applyDecorators(
    ApiOperation({ summary: 'Put a customer or site in a price list' }),
    ApiParam({ name: 'id', description: 'Catalog ID' }),
    ApiBody({ type: AddPriceListMemberDto }),
    ApiResponse({ status: 201, description: 'Created.' }),
    ApiResponse({ status: 400, description: 'Invalid input.' }),
    ApiResponse({ status: 404, description: 'Not found.' }),
  );
}

export function ApiUpdateCatalog() {
  return applyDecorators(
    ApiOperation({ summary: 'Update a catalog' }),
    ApiParam({ name: 'id', description: 'Catalog ID' }),
    ApiBody({ type: UpdateCatalogDto }),
    ApiResponse({ status: 200, description: 'Done.' }),
    ApiResponse({ status: 400, description: 'Invalid input.' }),
    ApiResponse({ status: 404, description: 'Not found.' }),
  );
}

export function ApiUpdatePriceRecord() {
  return applyDecorators(
    ApiOperation({ summary: 'Update a price record' }),
    ApiParam({ name: 'recordId', description: 'Price record ID' }),
    ApiBody({ type: UpdateCatalogPriceRecordDto }),
    ApiResponse({ status: 200, description: 'Done.' }),
    ApiResponse({ status: 400, description: 'Invalid input.' }),
    ApiResponse({ status: 404, description: 'Not found.' }),
  );
}

export function ApiSetActiveCatalog() {
  return applyDecorators(
    ApiOperation({ summary: 'Open or close a catalog for selling' }),
    ApiParam({ name: 'id', description: 'Catalog ID' }),
    ApiBody({ type: SetCatalogActiveDto }),
    ApiResponse({ status: 200, description: 'Done.' }),
    ApiResponse({ status: 400, description: 'Invalid input.' }),
    ApiResponse({ status: 404, description: 'Not found.' }),
  );
}

export function ApiSetListingActive() {
  return applyDecorators(
    ApiOperation({ summary: 'Open or close a listing for selling' }),
    ApiParam({ name: 'listingId', description: 'Listing ID' }),
    ApiBody({ type: SetCatalogListingActiveDto }),
    ApiResponse({ status: 200, description: 'Done.' }),
    ApiResponse({ status: 400, description: 'Invalid input.' }),
    ApiResponse({ status: 404, description: 'Not found.' }),
  );
}

export function ApiSetListingDeliveringSite() {
  return applyDecorators(
    ApiOperation({ summary: 'Set the site a listing ships from' }),
    ApiParam({ name: 'listingId', description: 'Listing ID' }),
    ApiBody({ type: SetCatalogListingDeliveringSiteDto }),
    ApiResponse({ status: 200, description: 'Done.' }),
    ApiResponse({ status: 400, description: 'Invalid input.' }),
    ApiResponse({ status: 404, description: 'Not found.' }),
  );
}

export function ApiFindByIdCatalog() {
  return applyDecorators(
    ApiOperation({ summary: 'Get a catalog' }),
    ApiParam({ name: 'id', description: 'Catalog ID' }),
    ApiResponse({ status: 200, type: CatalogResponseDto }),
    ApiResponse({ status: 404, description: 'Not found.' }),
  );
}

export function ApiFindPriceRecordById() {
  return applyDecorators(
    ApiOperation({ summary: 'Get a price record' }),
    ApiParam({ name: 'recordId', description: 'Price record ID' }),
    ApiResponse({ status: 200, type: CatalogPriceRecordResponseDto }),
    ApiResponse({ status: 404, description: 'Not found.' }),
  );
}

export function ApiGetTableCatalog() {
  return applyDecorators(
    ApiOperation({ summary: 'Catalogs table' }),
    ApiResponse({ status: 200, type: CatalogTableResponseDto }),
  );
}

export function ApiGetListingsTable() {
  return applyDecorators(
    ApiOperation({ summary: 'Catalog listings table' }),
    ApiParam({ name: 'id', description: 'Catalog ID' }),
    ApiResponse({ status: 200, type: CatalogListingTableResponseDto }),
    ApiResponse({ status: 404, description: 'Not found.' }),
  );
}

export function ApiGetPriceRecordsTable() {
  return applyDecorators(
    ApiOperation({ summary: 'Catalog price records table' }),
    ApiParam({ name: 'id', description: 'Catalog ID' }),
    ApiResponse({ status: 200, type: CatalogPriceRecordTableResponseDto }),
    ApiResponse({ status: 404, description: 'Not found.' }),
  );
}

export function ApiGetPriceListMembersTable() {
  return applyDecorators(
    ApiOperation({ summary: 'Catalog price list members table' }),
    ApiParam({ name: 'id', description: 'Catalog ID' }),
    ApiResponse({ status: 200, type: PriceListMemberTableResponseDto }),
    ApiResponse({ status: 404, description: 'Not found.' }),
  );
}

export function ApiDeleteCatalog() {
  return applyDecorators(
    ApiOperation({ summary: 'Delete a catalog' }),
    ApiParam({ name: 'id', description: 'Catalog ID' }),
    ApiResponse({ status: 200, description: 'Done.' }),
    ApiResponse({ status: 404, description: 'Not found.' }),
  );
}

export function ApiDeleteListing() {
  return applyDecorators(
    ApiOperation({ summary: 'Remove a listing' }),
    ApiParam({ name: 'listingId', description: 'Listing ID' }),
    ApiResponse({ status: 200, description: 'Done.' }),
    ApiResponse({ status: 404, description: 'Not found.' }),
  );
}

export function ApiBulkRemoveListings() {
  return applyDecorators(
    ApiOperation({ summary: 'Remove several listings' }),
    ApiParam({ name: 'id', description: 'Catalog ID' }),
    ApiBody({ type: BulkRemoveCatalogListingsDto }),
    ApiResponse({ status: 200, description: 'Done.' }),
    ApiResponse({ status: 400, description: 'Invalid input.' }),
    ApiResponse({ status: 404, description: 'Not found.' }),
  );
}

export function ApiDeletePriceRecord() {
  return applyDecorators(
    ApiOperation({ summary: 'Delete a price record' }),
    ApiParam({ name: 'recordId', description: 'Price record ID' }),
    ApiResponse({ status: 200, description: 'Done.' }),
    ApiResponse({ status: 404, description: 'Not found.' }),
  );
}

export function ApiRemovePriceListMember() {
  return applyDecorators(
    ApiOperation({ summary: 'Take a customer or site out of a price list' }),
    ApiParam({ name: 'memberId', description: 'Price list member ID' }),
    ApiResponse({ status: 200, description: 'Done.' }),
    ApiResponse({ status: 404, description: 'Not found.' }),
  );
}
