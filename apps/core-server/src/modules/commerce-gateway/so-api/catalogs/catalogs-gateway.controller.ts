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
import type { CatalogCreateResponseDto } from '@commerce/catalogs/dto/response/catalog-create-response.dto';
import type { CatalogListingTableResponseDto } from '@commerce/catalogs/dto/response/catalog-listing-table-response.dto';
import type { CatalogPriceRecordResponseDto } from '@commerce/catalogs/dto/response/catalog-price-record-response.dto';
import type { CatalogPriceRecordTableResponseDto } from '@commerce/catalogs/dto/response/catalog-price-record-table-response.dto';
import type { CatalogResponseDto } from '@commerce/catalogs/dto/response/catalog-response.dto';
import type { CatalogTableResponseDto } from '@commerce/catalogs/dto/response/catalog-table-response.dto';
import type { PriceListMemberTableResponseDto } from '@commerce/catalogs/dto/response/price-list-member-table-response.dto';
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
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthType, Require, UserId } from '@vritti/api-sdk/auth';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { SO_CATALOGS } from '@vritti/commerce-permissions/catalogs';
import { SessionTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import { OrgId, SalesOrgId } from '@/security/decorators';
import {
  ApiAddAllListings,
  ApiAddCategoryListings,
  ApiAddListings,
  ApiAddPriceListMember,
  ApiBulkRemoveListings,
  ApiCreateCatalog,
  ApiCreatePriceRecord,
  ApiDeleteCatalog,
  ApiDeleteListing,
  ApiDeletePriceRecord,
  ApiFindByIdCatalog,
  ApiFindPriceRecordById,
  ApiGetListingsTable,
  ApiGetPriceListMembersTable,
  ApiGetPriceRecordsTable,
  ApiGetTableCatalog,
  ApiRemovePriceListMember,
  ApiSetActiveCatalog,
  ApiSetListingActive,
  ApiSetListingDeliveringSite,
  ApiUpdateCatalog,
  ApiUpdatePriceRecord,
} from './docs/catalogs-gateway.docs';
import { SoCatalogsGatewayService } from './services/catalogs-gateway.service';

@ApiTags('Commerce - Sales Org Catalogs')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(SO_CATALOGS.featureCode)
@Controller('so/catalogs')
export class SoCatalogsGatewayController {
  private readonly logger = new Logger(SoCatalogsGatewayController.name);

  constructor(private readonly service: SoCatalogsGatewayService) {}

  // Create a catalog
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(SO_CATALOGS.add)
  @ApiCreateCatalog()
  create(
    @SalesOrgId() salesOrgId: string,
    @Body() dto: CreateCatalogDto,
  ): Promise<CreateResponseDto<CatalogCreateResponseDto>> {
    this.logger.log('POST /commerce-api/so/catalogs');
    return this.service.create(salesOrgId, dto);
  }

  // List variants in a catalog
  @Post(':id/listings')
  @HttpCode(HttpStatus.OK)
  @RequirePermission(SO_CATALOGS.listings.add)
  @ApiAddListings()
  addListings(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: AddCatalogListingsDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/so/catalogs/${id}/listings`);
    return this.service.addListings(id, dto);
  }

  // List every active variant of a category
  @Post(':id/listings/category')
  @HttpCode(HttpStatus.OK)
  @RequirePermission(SO_CATALOGS.listings.add)
  @ApiAddCategoryListings()
  addCategoryListings(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: AddCatalogCategoryListingsDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/so/catalogs/${id}/listings/category`);
    return this.service.addCategoryListings(id, dto.categoryId);
  }

  // List every active variant of the organization
  @Post(':id/listings/all')
  @HttpCode(HttpStatus.OK)
  @RequirePermission(SO_CATALOGS.listings.add)
  @ApiAddAllListings()
  addAllListings(@Param('id', new ParseUUIDPipe()) id: string): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/so/catalogs/${id}/listings/all`);
    return this.service.addAllListings(id);
  }

  // Add a price record
  @Post(':id/price-records')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(SO_CATALOGS.priceRecords.add)
  @ApiCreatePriceRecord()
  createPriceRecord(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CreateCatalogPriceRecordDto,
  ): Promise<CreateResponseDto<CatalogCreateResponseDto>> {
    this.logger.log(`POST /commerce-api/so/catalogs/${id}/price-records`);
    return this.service.createPriceRecord(id, dto);
  }

  // Put a customer or site in a price list
  @Post(':id/price-list-members')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(SO_CATALOGS.priceListMembers.add)
  @ApiAddPriceListMember()
  addPriceListMember(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: AddPriceListMemberDto,
  ): Promise<CreateResponseDto<CatalogCreateResponseDto>> {
    this.logger.log(`POST /commerce-api/so/catalogs/${id}/price-list-members`);
    return this.service.addPriceListMember(id, dto);
  }

  // Update a catalog
  @Patch(':id')
  @RequirePermission(SO_CATALOGS.edit)
  @ApiUpdateCatalog()
  update(@Param('id', new ParseUUIDPipe()) id: string, @Body() dto: UpdateCatalogDto): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/so/catalogs/${id}`);
    return this.service.update(id, dto);
  }

  // Update a price record
  @Patch('price-records/:recordId')
  @RequirePermission(SO_CATALOGS.priceRecords.edit)
  @ApiUpdatePriceRecord()
  updatePriceRecord(
    @Param('recordId', new ParseUUIDPipe()) recordId: string,
    @Body() dto: UpdateCatalogPriceRecordDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/so/catalogs/price-records/${recordId}`);
    return this.service.updatePriceRecord(recordId, dto);
  }

  // Open or close a catalog for selling
  @Patch(':id/active')
  @RequirePermission(SO_CATALOGS.toggle)
  @ApiSetActiveCatalog()
  setActive(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: SetCatalogActiveDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/so/catalogs/${id}/active`);
    return this.service.setActive(id, dto.isActive);
  }

  // Open or close a listing for selling
  @Patch('listings/:listingId/active')
  @RequirePermission(SO_CATALOGS.listings.toggle)
  @ApiSetListingActive()
  setListingActive(
    @Param('listingId', new ParseUUIDPipe()) listingId: string,
    @Body() dto: SetCatalogListingActiveDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/so/catalogs/listings/${listingId}/active`);
    return this.service.setListingActive(listingId, dto.isActive);
  }

  // Set the site a listing ships from
  @Patch('listings/:listingId/delivering-site')
  @RequirePermission(SO_CATALOGS.listings.edit)
  @ApiSetListingDeliveringSite()
  setListingDeliveringSite(
    @Param('listingId', new ParseUUIDPipe()) listingId: string,
    @Body() dto: SetCatalogListingDeliveringSiteDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/so/catalogs/listings/${listingId}/delivering-site`);
    return this.service.setListingDeliveringSite(listingId, dto);
  }

  // Get a catalog
  @Get(':id')
  @RequirePermission(SO_CATALOGS.view)
  @ApiFindByIdCatalog()
  findById(
    @SalesOrgId() salesOrgId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<CatalogResponseDto> {
    this.logger.log(`GET /commerce-api/so/catalogs/${id}`);
    return this.service.findById(salesOrgId, id);
  }

  // Get a price record
  @Get('price-records/:recordId')
  @RequirePermission(SO_CATALOGS.priceRecords.view)
  @ApiFindPriceRecordById()
  findPriceRecordById(
    @OrgId() orgId: string,
    @Param('recordId', new ParseUUIDPipe()) recordId: string,
  ): Promise<CatalogPriceRecordResponseDto> {
    this.logger.log(`GET /commerce-api/so/catalogs/price-records/${recordId}`);
    return this.service.findPriceRecordById(orgId, recordId);
  }

  // Catalogs table
  @Get('table')
  @RequirePermission(SO_CATALOGS.view)
  @ApiGetTableCatalog()
  getTable(@SalesOrgId() salesOrgId: string, @UserId() userId: string): Promise<CatalogTableResponseDto> {
    this.logger.log('GET /commerce-api/so/catalogs/table');
    return this.service.findForTable(salesOrgId, userId);
  }

  // Catalog listings table
  @Get(':id/listings/table')
  @RequirePermission(SO_CATALOGS.listings.view)
  @ApiGetListingsTable()
  getListingsTable(
    @OrgId() orgId: string,
    @UserId() userId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<CatalogListingTableResponseDto> {
    this.logger.log(`GET /commerce-api/so/catalogs/${id}/listings/table`);
    return this.service.findListingsForTable(orgId, userId, id);
  }

  // Catalog price records table
  @Get(':id/price-records/table')
  @RequirePermission(SO_CATALOGS.priceRecords.view)
  @ApiGetPriceRecordsTable()
  getPriceRecordsTable(
    @OrgId() orgId: string,
    @UserId() userId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<CatalogPriceRecordTableResponseDto> {
    this.logger.log(`GET /commerce-api/so/catalogs/${id}/price-records/table`);
    return this.service.findPriceRecordsForTable(orgId, userId, id);
  }

  // Catalog price list members table
  @Get(':id/price-list-members/table')
  @RequirePermission(SO_CATALOGS.priceListMembers.view)
  @ApiGetPriceListMembersTable()
  getPriceListMembersTable(
    @OrgId() orgId: string,
    @UserId() userId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<PriceListMemberTableResponseDto> {
    this.logger.log(`GET /commerce-api/so/catalogs/${id}/price-list-members/table`);
    return this.service.findPriceListMembersForTable(orgId, userId, id);
  }

  // Delete a catalog
  @Delete(':id')
  @RequirePermission(SO_CATALOGS.delete)
  @ApiDeleteCatalog()
  delete(@Param('id', new ParseUUIDPipe()) id: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/so/catalogs/${id}`);
    return this.service.delete(id);
  }

  // Remove a listing
  @Delete('listings/:listingId')
  @RequirePermission(SO_CATALOGS.listings.delete)
  @ApiDeleteListing()
  deleteListing(@Param('listingId', new ParseUUIDPipe()) listingId: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/so/catalogs/listings/${listingId}`);
    return this.service.deleteListing(listingId);
  }

  // Remove several listings
  @Post(':id/listings/bulk-remove')
  @HttpCode(HttpStatus.OK)
  @RequirePermission(SO_CATALOGS.listings.delete)
  @ApiBulkRemoveListings()
  bulkRemoveListings(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: BulkRemoveCatalogListingsDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/so/catalogs/${id}/listings/bulk-remove`);
    return this.service.bulkRemoveListings(id, dto);
  }

  // Delete a price record
  @Delete('price-records/:recordId')
  @RequirePermission(SO_CATALOGS.priceRecords.delete)
  @ApiDeletePriceRecord()
  deletePriceRecord(@Param('recordId', new ParseUUIDPipe()) recordId: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/so/catalogs/price-records/${recordId}`);
    return this.service.deletePriceRecord(recordId);
  }

  // Take a customer or site out of a price list
  @Delete('price-list-members/:memberId')
  @RequirePermission(SO_CATALOGS.priceListMembers.delete)
  @ApiRemovePriceListMember()
  removePriceListMember(@Param('memberId', new ParseUUIDPipe()) memberId: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/so/catalogs/price-list-members/${memberId}`);
    return this.service.removePriceListMember(memberId);
  }
}
