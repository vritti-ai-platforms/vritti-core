import { AddStockTransferItemDto } from '@commerce/stock-transfers/dto/request/add-stock-transfer-item.dto';
import { CancelStockTransferDto } from '@commerce/stock-transfers/dto/request/cancel-stock-transfer.dto';
import { ChangeStockTransferNotesDto } from '@commerce/stock-transfers/dto/request/change-stock-transfer-notes.dto';
import { CreateStockTransferDto } from '@commerce/stock-transfers/dto/request/create-stock-transfer.dto';
import { CreateStockTransferIssueDto } from '@commerce/stock-transfers/dto/request/create-stock-transfer-issue.dto';
import { CreateStockTransferReceiptDto } from '@commerce/stock-transfers/dto/request/create-stock-transfer-receipt.dto';
import { CreateStockTransferWriteOffDto } from '@commerce/stock-transfers/dto/request/create-stock-transfer-write-off.dto';
import { ReverseStockTransferIssueDto } from '@commerce/stock-transfers/dto/request/reverse-stock-transfer-issue.dto';
import { StockTransfersTableQueryDto } from '@commerce/stock-transfers/dto/request/stock-transfers-table-query.dto';
import { UpdateStockTransferItemDto } from '@commerce/stock-transfers/dto/request/update-stock-transfer-item.dto';
import type {
  CreatedStockTransferIssueResponseDto,
  CreatedStockTransferItemResponseDto,
  CreatedStockTransferReceiptResponseDto,
  CreatedStockTransferResponseDto,
} from '@commerce/stock-transfers/dto/response/created-stock-transfer-response.dto';
import type { StockTransferActionsResponseDto } from '@commerce/stock-transfers/dto/response/stock-transfer-actions-response.dto';
import type { StockTransferCountsResponseDto } from '@commerce/stock-transfers/dto/response/stock-transfer-counts-response.dto';
import type { StockTransferIssuePlanResponseDto } from '@commerce/stock-transfers/dto/response/stock-transfer-issue-plan-response.dto';
import type { StockTransferIssueResponseDto } from '@commerce/stock-transfers/dto/response/stock-transfer-issue-response.dto';
import type { StockTransferIssueTableResponseDto } from '@commerce/stock-transfers/dto/response/stock-transfer-issue-table-response.dto';
import type { StockTransferItemTableResponseDto } from '@commerce/stock-transfers/dto/response/stock-transfer-item-table-response.dto';
import type { StockTransferReceiptPlanLineResponseDto } from '@commerce/stock-transfers/dto/response/stock-transfer-receipt-plan-line-response.dto';
import type { StockTransferReceiptTableResponseDto } from '@commerce/stock-transfers/dto/response/stock-transfer-receipt-table-response.dto';
import type { StockTransferResponseDto } from '@commerce/stock-transfers/dto/response/stock-transfer-response.dto';
import type { StockTransferTableResponseDto } from '@commerce/stock-transfers/dto/response/stock-transfer-table-response.dto';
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
  Res,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthType, Require, UserId } from '@vritti/api-sdk/auth';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { SITE_STOCK_TRANSFERS } from '@vritti/commerce-permissions/stock-transfers';
import type { FastifyReply } from 'fastify';
import { SessionTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import { OrgId } from '@/security/decorators';
import {
  ApiAddItem,
  ApiCancel,
  ApiCancelItem,
  ApiChangeNotes,
  ApiCreate,
  ApiCreateIssue,
  ApiCreateReceipt,
  ApiCreateWriteOff,
  ApiDelete,
  ApiDeleteItem,
  ApiDownloadDeliveryNotePdf,
  ApiFindActions,
  ApiFindById,
  ApiFindCounts,
  ApiFindIssueById,
  ApiFindIssuePlan,
  ApiFindReceiptPlan,
  ApiGetIssuesTable,
  ApiGetItemsTable,
  ApiGetReceiptsTable,
  ApiGetTable,
  ApiRequest,
  ApiReverseIssue,
  ApiUpdateItem,
} from './docs/stock-transfers-gateway.docs';
import { StockTransfersGatewayService } from './services/stock-transfers-gateway.service';

@ApiTags('Commerce - Stock Transfers')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(SITE_STOCK_TRANSFERS.featureCode)
@Controller('site/stock-transfers')
export class StockTransfersGatewayController {
  private readonly logger = new Logger(StockTransfersGatewayController.name);

  constructor(private readonly service: StockTransfersGatewayService) {}

  // Raises a draft transfer at the site from one of its legal entity's other sites
  @Post()
  @RequirePermission(SITE_STOCK_TRANSFERS.add)
  @HttpCode(HttpStatus.CREATED)
  @ApiCreate()
  create(@Body() dto: CreateStockTransferDto): Promise<CreateResponseDto<CreatedStockTransferResponseDto>> {
    this.logger.log('POST /commerce-api/site/stock-transfers');
    return this.service.create(dto);
  }

  // Adds an item to a draft transfer
  @Post(':id/items')
  @RequirePermission(SITE_STOCK_TRANSFERS.edit)
  @HttpCode(HttpStatus.CREATED)
  @ApiAddItem()
  addItem(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: AddStockTransferItemDto,
  ): Promise<CreateResponseDto<CreatedStockTransferItemResponseDto>> {
    this.logger.log(`POST /commerce-api/site/stock-transfers/${id}/items`);
    return this.service.addItem(id, dto);
  }

  // Issues stock against a transfer the site supplies
  @Post(':id/issues')
  @RequirePermission(SITE_STOCK_TRANSFERS.issue)
  @HttpCode(HttpStatus.CREATED)
  @ApiCreateIssue()
  createIssue(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CreateStockTransferIssueDto,
    @OrgId() orgId: string,
  ): Promise<CreateResponseDto<CreatedStockTransferIssueResponseDto>> {
    this.logger.log(`POST /commerce-api/site/stock-transfers/${id}/issues`);
    return this.service.createIssue(id, dto, orgId);
  }

  // Receives stock in transit into the site's storage locations
  @Post(':id/receipts')
  @RequirePermission(SITE_STOCK_TRANSFERS.receive)
  @HttpCode(HttpStatus.CREATED)
  @ApiCreateReceipt()
  createReceipt(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CreateStockTransferReceiptDto,
  ): Promise<CreateResponseDto<CreatedStockTransferReceiptResponseDto>> {
    this.logger.log(`POST /commerce-api/site/stock-transfers/${id}/receipts`);
    return this.service.createReceipt(id, dto);
  }

  // Writes off stock in transit that won't arrive
  @Post(':id/write-offs')
  @RequirePermission(SITE_STOCK_TRANSFERS.receive)
  @HttpCode(HttpStatus.CREATED)
  @ApiCreateWriteOff()
  createWriteOff(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CreateStockTransferWriteOffDto,
    @OrgId() orgId: string,
  ): Promise<CreateResponseDto<CreatedStockTransferReceiptResponseDto>> {
    this.logger.log(`POST /commerce-api/site/stock-transfers/${id}/write-offs`);
    return this.service.createWriteOff(id, dto, orgId);
  }

  // Changes a draft transfer item's unit, quantity or needed-by date
  @Patch(':id/items/:itemId')
  @RequirePermission(SITE_STOCK_TRANSFERS.edit)
  @ApiUpdateItem()
  updateItem(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
    @Body() dto: UpdateStockTransferItemDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/site/stock-transfers/${id}/items/${itemId}`);
    return this.service.updateItem(id, itemId, dto);
  }

  // Changes a transfer's notes
  @Patch(':id/notes')
  @RequirePermission(SITE_STOCK_TRANSFERS.edit)
  @ApiChangeNotes()
  changeNotes(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: ChangeStockTransferNotesDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/site/stock-transfers/${id}/notes`);
    return this.service.changeNotes(id, dto);
  }

  // Sends a draft transfer to its supplying site
  @Post(':id/request')
  @RequirePermission(SITE_STOCK_TRANSFERS.request)
  @HttpCode(HttpStatus.OK)
  @ApiRequest()
  request(@Param('id', new ParseUUIDPipe()) id: string, @OrgId() orgId: string): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/site/stock-transfers/${id}/request`);
    return this.service.request(id, orgId);
  }

  // Takes back an issue nothing of which has arrived: stock returns to the supplying site and its invoice is credited
  @Post(':id/issues/:issueId/reverse')
  @RequirePermission(SITE_STOCK_TRANSFERS.issue)
  @HttpCode(HttpStatus.OK)
  @ApiReverseIssue()
  reverseIssue(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('issueId', new ParseUUIDPipe()) issueId: string,
    @Body() dto: ReverseStockTransferIssueDto,
    @OrgId() orgId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/site/stock-transfers/${id}/issues/${issueId}/reverse`);
    return this.service.reverseIssue(id, issueId, dto, orgId);
  }

  // Cancels a whole transfer nothing of which is issued
  @Post(':id/cancel')
  @RequirePermission(SITE_STOCK_TRANSFERS.delete)
  @HttpCode(HttpStatus.OK)
  @ApiCancel()
  cancel(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CancelStockTransferDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/site/stock-transfers/${id}/cancel`);
    return this.service.cancel(id, dto);
  }

  // Cancels what is left to issue of a requested transfer's item
  @Post(':id/items/:itemId/cancel')
  @RequirePermission(SITE_STOCK_TRANSFERS.edit)
  @HttpCode(HttpStatus.OK)
  @ApiCancelItem()
  cancelItem(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
    @Body() dto: CancelStockTransferDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/site/stock-transfers/${id}/items/${itemId}/cancel`);
    return this.service.cancelItem(id, itemId, dto);
  }

  // Returns one transfer with both sites, their tax registration numbers, the supplier and the purchasing organization
  @Get(':id')
  @RequirePermission(SITE_STOCK_TRANSFERS.view)
  @ApiFindById()
  findById(@Param('id', new ParseUUIDPipe()) id: string, @OrgId() orgId: string): Promise<StockTransferResponseDto> {
    this.logger.log(`GET /commerce-api/site/stock-transfers/${id}`);
    return this.service.findById(id, orgId);
  }

  // Returns one issue with its batches, transport document and tax invoice
  @Get('issues/:issueId')
  @RequirePermission(SITE_STOCK_TRANSFERS.view)
  @ApiFindIssueById()
  findIssueById(
    @Param('issueId', new ParseUUIDPipe()) issueId: string,
    @OrgId() orgId: string,
  ): Promise<StockTransferIssueResponseDto> {
    this.logger.log(`GET /commerce-api/site/stock-transfers/issues/${issueId}`);
    return this.service.findIssueById(issueId, orgId);
  }

  // Returns one page of the transfers to the site, or of those it supplies
  @Get('table')
  @RequirePermission(SITE_STOCK_TRANSFERS.view)
  @ApiGetTable()
  getTable(
    @Query() query: StockTransfersTableQueryDto,
    @UserId() userId: string,
    @OrgId() orgId: string,
  ): Promise<StockTransferTableResponseDto> {
    this.logger.log(`GET /commerce-api/site/stock-transfers/table?view=${query.view}`);
    return this.service.findForTable(query.view, userId, orgId);
  }

  // Returns one page of a transfer's items with how far each has got
  @Get(':id/items/table')
  @RequirePermission(SITE_STOCK_TRANSFERS.view)
  @ApiGetItemsTable()
  getItemsTable(
    @Param('id', new ParseUUIDPipe()) id: string,
    @UserId() userId: string,
  ): Promise<StockTransferItemTableResponseDto> {
    this.logger.log(`GET /commerce-api/site/stock-transfers/${id}/items/table`);
    return this.service.findItemsTable(id, userId);
  }

  // Returns one page of a transfer's issues
  @Get(':id/issues/table')
  @RequirePermission(SITE_STOCK_TRANSFERS.view)
  @ApiGetIssuesTable()
  getIssuesTable(
    @Param('id', new ParseUUIDPipe()) id: string,
    @UserId() userId: string,
  ): Promise<StockTransferIssueTableResponseDto> {
    this.logger.log(`GET /commerce-api/site/stock-transfers/${id}/issues/table`);
    return this.service.findIssuesTable(id, userId);
  }

  // Returns one page of a transfer's receipts and write-offs
  @Get(':id/receipts/table')
  @RequirePermission(SITE_STOCK_TRANSFERS.view)
  @ApiGetReceiptsTable()
  getReceiptsTable(
    @Param('id', new ParseUUIDPipe()) id: string,
    @UserId() userId: string,
  ): Promise<StockTransferReceiptTableResponseDto> {
    this.logger.log(`GET /commerce-api/site/stock-transfers/${id}/receipts/table`);
    return this.service.findReceiptsTable(id, userId);
  }

  // Returns how many items, issues and receipts a transfer has, for its tabs
  @Get(':id/counts')
  @RequirePermission(SITE_STOCK_TRANSFERS.view)
  @ApiFindCounts()
  findCounts(@Param('id', new ParseUUIDPipe()) id: string): Promise<StockTransferCountsResponseDto> {
    this.logger.log(`GET /commerce-api/site/stock-transfers/${id}/counts`);
    return this.service.findCounts(id);
  }

  // Returns what the site may do with a transfer now and why the rest is blocked
  @Get(':id/actions')
  @RequirePermission(SITE_STOCK_TRANSFERS.view)
  @ApiFindActions()
  findActions(@Param('id', new ParseUUIDPipe()) id: string): Promise<StockTransferActionsResponseDto> {
    this.logger.log(`GET /commerce-api/site/stock-transfers/${id}/actions`);
    return this.service.findActions(id);
  }

  // Proposes how the supplying site issues what is left of each item, earliest expiry first
  @Get(':id/issue-plan')
  @RequirePermission(SITE_STOCK_TRANSFERS.issue)
  @ApiFindIssuePlan()
  findIssuePlan(
    @Param('id', new ParseUUIDPipe()) id: string,
    @OrgId() orgId: string,
  ): Promise<StockTransferIssuePlanResponseDto> {
    this.logger.log(`GET /commerce-api/site/stock-transfers/${id}/issue-plan`);
    return this.service.findIssuePlan(id, orgId);
  }

  // Returns every issued batch still on its way to the site
  @Get(':id/receipt-plan')
  @RequirePermission(SITE_STOCK_TRANSFERS.receive)
  @ApiFindReceiptPlan()
  findReceiptPlan(@Param('id', new ParseUUIDPipe()) id: string): Promise<StockTransferReceiptPlanLineResponseDto[]> {
    this.logger.log(`GET /commerce-api/site/stock-transfers/${id}/receipt-plan`);
    return this.service.findReceiptPlan(id);
  }

  // Streams a delivery note issue as its PDF
  @Get('issues/:issueId/delivery-note.pdf')
  @RequirePermission(SITE_STOCK_TRANSFERS.view)
  @ApiDownloadDeliveryNotePdf()
  async downloadDeliveryNotePdf(
    @Param('issueId', new ParseUUIDPipe()) issueId: string,
    @OrgId() orgId: string,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    this.logger.log(`GET /commerce-api/site/stock-transfers/issues/${issueId}/delivery-note.pdf`);
    const { buffer, filename } = await this.service.downloadDeliveryNotePdf(issueId, orgId);
    void reply
      .header('Content-Type', 'application/pdf')
      .header('Content-Disposition', `inline; filename="${filename}"`)
      .send(buffer);
  }

  // Deletes a draft transfer
  @Delete(':id')
  @RequirePermission(SITE_STOCK_TRANSFERS.delete)
  @ApiDelete()
  delete(@Param('id', new ParseUUIDPipe()) id: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/site/stock-transfers/${id}`);
    return this.service.delete(id);
  }

  // Removes an item from a draft transfer
  @Delete(':id/items/:itemId')
  @RequirePermission(SITE_STOCK_TRANSFERS.edit)
  @ApiDeleteItem()
  deleteItem(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/site/stock-transfers/${id}/items/${itemId}`);
    return this.service.deleteItem(id, itemId);
  }
}
