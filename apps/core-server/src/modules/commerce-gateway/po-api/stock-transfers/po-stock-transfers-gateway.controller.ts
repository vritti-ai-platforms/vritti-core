import { CancelStockTransferDto } from '@commerce/stock-transfers/dto/request/cancel-stock-transfer.dto';
import type { StockTransferActionsResponseDto } from '@commerce/stock-transfers/dto/response/stock-transfer-actions-response.dto';
import type { StockTransferCountsResponseDto } from '@commerce/stock-transfers/dto/response/stock-transfer-counts-response.dto';
import type { StockTransferIssueTableResponseDto } from '@commerce/stock-transfers/dto/response/stock-transfer-issue-table-response.dto';
import type { StockTransferItemTableResponseDto } from '@commerce/stock-transfers/dto/response/stock-transfer-item-table-response.dto';
import type { StockTransferReceiptTableResponseDto } from '@commerce/stock-transfers/dto/response/stock-transfer-receipt-table-response.dto';
import type { StockTransferResponseDto } from '@commerce/stock-transfers/dto/response/stock-transfer-response.dto';
import type { StockTransferTableResponseDto } from '@commerce/stock-transfers/dto/response/stock-transfer-table-response.dto';
import { Body, Controller, Get, HttpCode, HttpStatus, Logger, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthType, Require, UserId } from '@vritti/api-sdk/auth';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { PO_STOCK_TRANSFERS } from '@vritti/commerce-permissions/stock-transfers';
import { SessionTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import { OrgId } from '@/security/decorators';
import {
  ApiCancel,
  ApiFindActions,
  ApiFindById,
  ApiFindCounts,
  ApiGetIssuesTable,
  ApiGetItemsTable,
  ApiGetReceiptsTable,
  ApiGetTable,
  ApiRequest,
} from './docs/po-stock-transfers-gateway.docs';
import { PoStockTransfersGatewayService } from './services/po-stock-transfers-gateway.service';

@ApiTags('Commerce - Purchasing Org Stock Transfers')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(PO_STOCK_TRANSFERS.featureCode)
@Controller('po/stock-transfers')
export class PoStockTransfersGatewayController {
  private readonly logger = new Logger(PoStockTransfersGatewayController.name);

  constructor(private readonly service: PoStockTransfersGatewayService) {}

  // Sends one of the purchasing organization's draft transfers to its supplying site
  @Post(':id/request')
  @RequirePermission(PO_STOCK_TRANSFERS.request)
  @HttpCode(HttpStatus.OK)
  @ApiRequest()
  request(@Param('id', new ParseUUIDPipe()) id: string, @OrgId() orgId: string): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/po/stock-transfers/${id}/request`);
    return this.service.request(id, orgId);
  }

  // Cancels one of the purchasing organization's transfers nothing of which is issued
  @Post(':id/cancel')
  @RequirePermission(PO_STOCK_TRANSFERS.delete)
  @HttpCode(HttpStatus.OK)
  @ApiCancel()
  cancel(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CancelStockTransferDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/po/stock-transfers/${id}/cancel`);
    return this.service.cancel(id, dto);
  }

  // Returns one transfer with both sites, their tax registration numbers, the supplier and the purchasing organization
  @Get(':id')
  @RequirePermission(PO_STOCK_TRANSFERS.view)
  @ApiFindById()
  findById(@Param('id', new ParseUUIDPipe()) id: string, @OrgId() orgId: string): Promise<StockTransferResponseDto> {
    this.logger.log(`GET /commerce-api/po/stock-transfers/${id}`);
    return this.service.findById(id, orgId);
  }

  // Returns one page of the purchasing organization's transfers in the caller's purchasing groups
  @Get('table')
  @RequirePermission(PO_STOCK_TRANSFERS.view)
  @ApiGetTable()
  getTable(@UserId() userId: string, @OrgId() orgId: string): Promise<StockTransferTableResponseDto> {
    this.logger.log('GET /commerce-api/po/stock-transfers/table');
    return this.service.findForTable(userId, orgId);
  }

  // Returns one page of a transfer's items with how far each has got
  @Get(':id/items/table')
  @RequirePermission(PO_STOCK_TRANSFERS.view)
  @ApiGetItemsTable()
  getItemsTable(
    @Param('id', new ParseUUIDPipe()) id: string,
    @UserId() userId: string,
  ): Promise<StockTransferItemTableResponseDto> {
    this.logger.log(`GET /commerce-api/po/stock-transfers/${id}/items/table`);
    return this.service.findItemsTable(id, userId);
  }

  // Returns one page of a transfer's issues
  @Get(':id/issues/table')
  @RequirePermission(PO_STOCK_TRANSFERS.view)
  @ApiGetIssuesTable()
  getIssuesTable(
    @Param('id', new ParseUUIDPipe()) id: string,
    @UserId() userId: string,
  ): Promise<StockTransferIssueTableResponseDto> {
    this.logger.log(`GET /commerce-api/po/stock-transfers/${id}/issues/table`);
    return this.service.findIssuesTable(id, userId);
  }

  // Returns one page of a transfer's receipts and write-offs
  @Get(':id/receipts/table')
  @RequirePermission(PO_STOCK_TRANSFERS.view)
  @ApiGetReceiptsTable()
  getReceiptsTable(
    @Param('id', new ParseUUIDPipe()) id: string,
    @UserId() userId: string,
  ): Promise<StockTransferReceiptTableResponseDto> {
    this.logger.log(`GET /commerce-api/po/stock-transfers/${id}/receipts/table`);
    return this.service.findReceiptsTable(id, userId);
  }

  // Returns how many items, issues and receipts a transfer has, for its tabs
  @Get(':id/counts')
  @RequirePermission(PO_STOCK_TRANSFERS.view)
  @ApiFindCounts()
  findCounts(@Param('id', new ParseUUIDPipe()) id: string): Promise<StockTransferCountsResponseDto> {
    this.logger.log(`GET /commerce-api/po/stock-transfers/${id}/counts`);
    return this.service.findCounts(id);
  }

  // Returns what the purchasing organization may do with a transfer now and why the rest is blocked
  @Get(':id/actions')
  @RequirePermission(PO_STOCK_TRANSFERS.view)
  @ApiFindActions()
  findActions(@Param('id', new ParseUUIDPipe()) id: string): Promise<StockTransferActionsResponseDto> {
    this.logger.log(`GET /commerce-api/po/stock-transfers/${id}/actions`);
    return this.service.findActions(id);
  }
}
