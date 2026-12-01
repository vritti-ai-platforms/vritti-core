import { AddSupplierQuotationItemDto } from '@commerce/supplier-quotations/dto/request/add-supplier-quotation-item.dto';
import { CreateSupplierQuotationDto } from '@commerce/supplier-quotations/dto/request/create-supplier-quotation.dto';
import { SupplierQuotationItemFieldsDto } from '@commerce/supplier-quotations/dto/request/supplier-quotation-item-fields.dto';
import { UpdateSupplierQuotationDto } from '@commerce/supplier-quotations/dto/request/update-supplier-quotation.dto';
import type { SupplierQuotationCountsResponseDto } from '@commerce/supplier-quotations/dto/response/supplier-quotation-counts-response.dto';
import type {
  SupplierQuotationDetailResponseDto,
  SupplierQuotationResponseDto,
} from '@commerce/supplier-quotations/dto/response/supplier-quotation-response.dto';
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
import { PO_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { SessionTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import { OrgId } from '@/security/decorators';
import {
  ApiAddPoSupplierQuotationItem,
  ApiCreatePoSupplierQuotation,
  ApiDeletePoSupplierQuotation,
  ApiDeletePoSupplierQuotationItem,
  ApiDeletePoSupplierQuotationPosting,
  ApiFindPoSupplierQuotationById,
  ApiFindPoSupplierQuotationCounts,
  ApiFindPoSupplierQuotationsTable,
  ApiPostPoSupplierQuotation,
  ApiUpdatePoSupplierQuotation,
  ApiUpdatePoSupplierQuotationItem,
} from './docs/po-supplier-quotations-gateway.docs';
import { PoSupplierQuotationsGatewayService } from './services/po-supplier-quotations-gateway.service';

@ApiTags('Commerce - Purchasing Org Supplier Quotations')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(PO_SUPPLIERS.featureCode)
@Controller('po/suppliers/:id/quotations')
export class PoSupplierQuotationsGatewayController {
  private readonly logger = new Logger(PoSupplierQuotationsGatewayController.name);

  constructor(private readonly service: PoSupplierQuotationsGatewayService) {}

  // Records a draft quotation of the purchasing organization
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(PO_SUPPLIERS.quotations.add)
  @ApiCreatePoSupplierQuotation()
  create(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @Body() dto: CreateSupplierQuotationDto,
  ): Promise<CreateResponseDto<Omit<SupplierQuotationResponseDto, 'purchasingOrganizationName'>>> {
    this.logger.log(`POST /commerce-api/po/suppliers/${supplierId}/quotations`);
    return this.service.create(supplierId, dto);
  }

  // Adds a line to a draft quotation
  @Post(':quotationId/items')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(PO_SUPPLIERS.quotations.edit)
  @ApiAddPoSupplierQuotationItem()
  addItem(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @Param('quotationId', new ParseUUIDPipe()) quotationId: string,
    @Body() dto: AddSupplierQuotationItemDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/po/suppliers/${supplierId}/quotations/${quotationId}/items`);
    return this.service.addItem(quotationId, dto);
  }

  // Updates a quotation's header
  @Patch(':quotationId')
  @RequirePermission(PO_SUPPLIERS.quotations.edit)
  @ApiUpdatePoSupplierQuotation()
  update(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @Param('quotationId', new ParseUUIDPipe()) quotationId: string,
    @Body() dto: UpdateSupplierQuotationDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/po/suppliers/${supplierId}/quotations/${quotationId}`);
    return this.service.update(quotationId, dto);
  }

  // Updates a line of a draft quotation
  @Patch(':quotationId/items/:itemId')
  @RequirePermission(PO_SUPPLIERS.quotations.edit)
  @ApiUpdatePoSupplierQuotationItem()
  updateItem(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @Param('quotationId', new ParseUUIDPipe()) quotationId: string,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
    @Body() dto: SupplierQuotationItemFieldsDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/po/suppliers/${supplierId}/quotations/${quotationId}/items/${itemId}`);
    return this.service.updateItem(quotationId, itemId, dto);
  }

  // Posts the quotation as the purchasing organization's prices
  @Post(':quotationId/postings')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(PO_SUPPLIERS.quotations.post)
  @ApiPostPoSupplierQuotation()
  post(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @Param('quotationId', new ParseUUIDPipe()) quotationId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/po/suppliers/${supplierId}/quotations/${quotationId}/postings`);
    return this.service.post(quotationId);
  }

  // Returns a quotation with its lines and postings
  @Get(':quotationId')
  @RequirePermission(PO_SUPPLIERS.quotations.view)
  @ApiFindPoSupplierQuotationById()
  findById(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @Param('quotationId', new ParseUUIDPipe()) quotationId: string,
    @OrgId() orgId: string,
  ): Promise<SupplierQuotationDetailResponseDto> {
    this.logger.log(`GET /commerce-api/po/suppliers/${supplierId}/quotations/${quotationId}`);
    return this.service.findById(quotationId, orgId);
  }

  // Returns the supplier's quotations of the purchasing organization for the data table
  @Get('table')
  @RequirePermission(PO_SUPPLIERS.quotations.view)
  @ApiFindPoSupplierQuotationsTable()
  getTable(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @UserId() userId: string,
    @OrgId() orgId: string,
  ): Promise<SupplierQuotationTableResponseDto> {
    this.logger.log(`GET /commerce-api/po/suppliers/${supplierId}/quotations/table`);
    return this.service.findForTable(supplierId, userId, orgId);
  }

  // Counts a quotation's lines and postings, one per tab of its page
  @Get(':quotationId/counts')
  @RequirePermission(PO_SUPPLIERS.quotations.view)
  @ApiFindPoSupplierQuotationCounts()
  findCounts(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @Param('quotationId', new ParseUUIDPipe()) quotationId: string,
  ): Promise<SupplierQuotationCountsResponseDto> {
    this.logger.log(`GET /commerce-api/po/suppliers/${supplierId}/quotations/${quotationId}/counts`);
    return this.service.findCounts(quotationId);
  }

  // Deletes a quotation with every posting and its prices
  @Delete(':quotationId')
  @RequirePermission(PO_SUPPLIERS.quotations.delete)
  @ApiDeletePoSupplierQuotation()
  delete(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @Param('quotationId', new ParseUUIDPipe()) quotationId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/po/suppliers/${supplierId}/quotations/${quotationId}`);
    return this.service.delete(quotationId);
  }

  // Removes a line from a draft quotation
  @Delete(':quotationId/items/:itemId')
  @RequirePermission(PO_SUPPLIERS.quotations.edit)
  @ApiDeletePoSupplierQuotationItem()
  removeItem(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @Param('quotationId', new ParseUUIDPipe()) quotationId: string,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/po/suppliers/${supplierId}/quotations/${quotationId}/items/${itemId}`);
    return this.service.removeItem(quotationId, itemId);
  }

  // Removes the quotation's posting, restoring the prices it replaced
  @Delete(':quotationId/postings')
  @RequirePermission(PO_SUPPLIERS.quotations.post)
  @ApiDeletePoSupplierQuotationPosting()
  removePosting(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @Param('quotationId', new ParseUUIDPipe()) quotationId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/po/suppliers/${supplierId}/quotations/${quotationId}/postings`);
    return this.service.removePosting(quotationId);
  }
}
