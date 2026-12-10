import { AddSupplierQuotationItemDto } from '@commerce/supplier-quotations/dto/request/add-supplier-quotation-item.dto';
import { CreateSupplierQuotationDto } from '@commerce/supplier-quotations/dto/request/create-supplier-quotation.dto';
import { PostSupplierQuotationDto } from '@commerce/supplier-quotations/dto/request/post-supplier-quotation.dto';
import { SupplierQuotationItemFieldsDto } from '@commerce/supplier-quotations/dto/request/supplier-quotation-item-fields.dto';
import { UpdateSupplierQuotationDto } from '@commerce/supplier-quotations/dto/request/update-supplier-quotation.dto';
import type { CreatedSupplierQuotationResponseDto } from '@commerce/supplier-quotations/dto/response/created-supplier-quotation-response.dto';
import type { QuotationPostingOptionsResponseDto } from '@commerce/supplier-quotations/dto/response/quotation-posting-options-response.dto';
import type { SupplierQuotationCountsResponseDto } from '@commerce/supplier-quotations/dto/response/supplier-quotation-counts-response.dto';
import type { SupplierQuotationPostingChangeTableResponseDto } from '@commerce/supplier-quotations/dto/response/supplier-quotation-posting-change-table-response.dto';
import type { SupplierQuotationDetailResponseDto } from '@commerce/supplier-quotations/dto/response/supplier-quotation-response.dto';
import type { SupplierQuotationTableResponseDto } from '@commerce/supplier-quotations/dto/response/supplier-quotation-table-response.dto';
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
import { PO_QUOTATIONS } from '@vritti/commerce-permissions/quotations';
import { SessionTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import { OrgId } from '@/security/decorators';
import {
  ApiAddPoQuotationItem,
  ApiCreatePoQuotation,
  ApiDeletePoQuotation,
  ApiDeletePoQuotationItem,
  ApiDeletePoQuotationPosting,
  ApiFindPoQuotationById,
  ApiFindPoQuotationCounts,
  ApiFindPoQuotationPostingChangesTable,
  ApiFindPoQuotationPostingOptions,
  ApiFindPoQuotationsTable,
  ApiPostPoQuotation,
  ApiUpdatePoQuotation,
  ApiUpdatePoQuotationItem,
} from './docs/po-quotations-gateway.docs';
import { PoQuotationsGatewayService } from './services/po-quotations-gateway.service';

@ApiTags('Commerce - Purchasing Org Quotations')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(PO_QUOTATIONS.featureCode)
@Controller('po/quotations')
export class PoQuotationsGatewayController {
  private readonly logger = new Logger(PoQuotationsGatewayController.name);

  constructor(private readonly service: PoQuotationsGatewayService) {}

  // Records a draft quotation of the purchasing organization
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(PO_QUOTATIONS.add)
  @ApiCreatePoQuotation()
  create(@Body() dto: CreateSupplierQuotationDto): Promise<CreateResponseDto<CreatedSupplierQuotationResponseDto>> {
    this.logger.log('POST /commerce-api/po/quotations');
    return this.service.create(dto);
  }

  // Adds a line to a draft quotation
  @Post(':id/items')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(PO_QUOTATIONS.edit)
  @ApiAddPoQuotationItem()
  addItem(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: AddSupplierQuotationItemDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/po/quotations/${id}/items`);
    return this.service.addItem(id, dto);
  }

  // Updates a quotation's header
  @Patch(':id')
  @RequirePermission(PO_QUOTATIONS.edit)
  @ApiUpdatePoQuotation()
  update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateSupplierQuotationDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/po/quotations/${id}`);
    return this.service.update(id, dto);
  }

  // Updates a line of a draft quotation
  @Patch(':id/items/:itemId')
  @RequirePermission(PO_QUOTATIONS.edit)
  @ApiUpdatePoQuotationItem()
  updateItem(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
    @Body() dto: SupplierQuotationItemFieldsDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/po/quotations/${id}/items/${itemId}`);
    return this.service.updateItem(id, itemId, dto);
  }

  // Posts the quotation as the purchasing organization's prices for the chosen sites, or for every site
  @Post(':id/postings')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(PO_QUOTATIONS.post)
  @ApiPostPoQuotation()
  post(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: PostSupplierQuotationDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/po/quotations/${id}/postings`);
    return this.service.post(id, dto);
  }

  // Returns a quotation with its lines and the sites it's posted to
  @Get(':id')
  @RequirePermission(PO_QUOTATIONS.view)
  @ApiFindPoQuotationById()
  findById(
    @Param('id', new ParseUUIDPipe()) id: string,
    @OrgId() orgId: string,
  ): Promise<SupplierQuotationDetailResponseDto> {
    this.logger.log(`GET /commerce-api/po/quotations/${id}`);
    return this.service.findById(id, orgId);
  }

  // Returns the purchasing organization's quotations from every supplier for the data table
  @Get('table')
  @RequirePermission(PO_QUOTATIONS.view)
  @ApiFindPoQuotationsTable()
  getTable(@UserId() userId: string): Promise<SupplierQuotationTableResponseDto> {
    this.logger.log('GET /commerce-api/po/quotations/table');
    return this.service.findForTable(userId);
  }

  // Returns what a quotation's posting wrote, created or changed, for the data table
  @Get(':id/posting-changes/table')
  @RequirePermission(PO_QUOTATIONS.view)
  @ApiFindPoQuotationPostingChangesTable()
  findPostingChangesTable(
    @Param('id', new ParseUUIDPipe()) id: string,
    @UserId() userId: string,
    @OrgId() orgId: string,
  ): Promise<SupplierQuotationPostingChangeTableResponseDto> {
    this.logger.log(`GET /commerce-api/po/quotations/${id}/posting-changes/table`);
    return this.service.findPostingChangesTable(id, userId, orgId);
  }

  // Counts a quotation's lines and its posting's changes, one per tab of its page
  @Get(':id/counts')
  @RequirePermission(PO_QUOTATIONS.view)
  @ApiFindPoQuotationCounts()
  findCounts(@Param('id', new ParseUUIDPipe()) id: string): Promise<SupplierQuotationCountsResponseDto> {
    this.logger.log(`GET /commerce-api/po/quotations/${id}/counts`);
    return this.service.findCounts(id);
  }

  // Returns whether the quotation can be posted to every site and to each of its sites, and what stops it
  @Get(':id/posting-options')
  @RequirePermission(PO_QUOTATIONS.view)
  @ApiFindPoQuotationPostingOptions()
  findPostingOptions(
    @Param('id', new ParseUUIDPipe()) id: string,
    @OrgId() orgId: string,
  ): Promise<QuotationPostingOptionsResponseDto> {
    this.logger.log(`GET /commerce-api/po/quotations/${id}/posting-options`);
    return this.service.findPostingOptions(id, orgId);
  }

  // Deletes a quotation, removing its posting and prices first
  @Delete(':id')
  @RequirePermission(PO_QUOTATIONS.delete)
  @ApiDeletePoQuotation()
  delete(@Param('id', new ParseUUIDPipe()) id: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/po/quotations/${id}`);
    return this.service.delete(id);
  }

  // Removes a line from a draft quotation
  @Delete(':id/items/:itemId')
  @RequirePermission(PO_QUOTATIONS.edit)
  @ApiDeletePoQuotationItem()
  removeItem(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/po/quotations/${id}/items/${itemId}`);
    return this.service.removeItem(id, itemId);
  }

  // Removes the quotation's posting, restoring the prices it replaced
  @Delete(':id/postings')
  @RequirePermission(PO_QUOTATIONS.post)
  @ApiDeletePoQuotationPosting()
  removePosting(@Param('id', new ParseUUIDPipe()) id: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/po/quotations/${id}/postings`);
    return this.service.removePosting(id);
  }
}
