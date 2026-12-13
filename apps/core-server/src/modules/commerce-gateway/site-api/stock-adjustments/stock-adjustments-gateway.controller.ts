import { AddChangeStockAdjustmentLineDto } from '@commerce/stock-adjustments/dto/request/add-change-stock-adjustment-line.dto';
import { AddOpeningStockAdjustmentLineDto } from '@commerce/stock-adjustments/dto/request/add-opening-stock-adjustment-line.dto';
import { AddStockAdjustmentLineItemDto } from '@commerce/stock-adjustments/dto/request/add-stock-adjustment-line-item.dto';
import { AddStockAdjustmentLotDto } from '@commerce/stock-adjustments/dto/request/add-stock-adjustment-lot.dto';
import { CreateStockAdjustmentDto } from '@commerce/stock-adjustments/dto/request/create-stock-adjustment.dto';
import { UpdateChangeStockAdjustmentLineDto } from '@commerce/stock-adjustments/dto/request/update-change-stock-adjustment-line.dto';
import { UpdateOpeningStockAdjustmentLineDto } from '@commerce/stock-adjustments/dto/request/update-opening-stock-adjustment-line.dto';
import { UpdateStockAdjustmentDto } from '@commerce/stock-adjustments/dto/request/update-stock-adjustment.dto';
import { UpdateStockAdjustmentLineItemDto } from '@commerce/stock-adjustments/dto/request/update-stock-adjustment-line-item.dto';
import { UpdateStockAdjustmentLotDto } from '@commerce/stock-adjustments/dto/request/update-stock-adjustment-lot.dto';
import type { CreatedStockAdjustmentLotResponseDto } from '@commerce/stock-adjustments/dto/response/created-stock-adjustment-lot-response.dto';
import type { StockAdjustmentCountsResponseDto } from '@commerce/stock-adjustments/dto/response/stock-adjustment-counts-response.dto';
import type { StockAdjustmentLineItemResponseDto } from '@commerce/stock-adjustments/dto/response/stock-adjustment-line-item-response.dto';
import type { StockAdjustmentLineItemTableResponseDto } from '@commerce/stock-adjustments/dto/response/stock-adjustment-line-item-table-response.dto';
import type { StockAdjustmentLineResponseDto } from '@commerce/stock-adjustments/dto/response/stock-adjustment-line-response.dto';
import type { StockAdjustmentLineTableResponseDto } from '@commerce/stock-adjustments/dto/response/stock-adjustment-line-table-response.dto';
import type { StockAdjustmentLotDetailResponseDto } from '@commerce/stock-adjustments/dto/response/stock-adjustment-lot-detail-response.dto';
import type { StockAdjustmentLotResponseDto } from '@commerce/stock-adjustments/dto/response/stock-adjustment-lot-response.dto';
import type { StockAdjustmentResponseDto } from '@commerce/stock-adjustments/dto/response/stock-adjustment-response.dto';
import type { StockAdjustmentTableResponseDto } from '@commerce/stock-adjustments/dto/response/stock-adjustment-table-response.dto';
import type { StockAdjustmentTreeNodeResponseDto } from '@commerce/stock-adjustments/dto/response/stock-adjustment-tree-response.dto';
import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Logger, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthType, Require, UserId } from '@vritti/api-sdk/auth';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { SITE_STOCK_ADJUSTMENTS } from '@vritti/commerce-permissions/stock-adjustments';
import { SessionTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import {
  ApiAddStockAdjustmentLineItem,
  ApiFindStockAdjustmentById,
  ApiFindStockAdjustmentCounts,
  ApiGetStockAdjustmentLine,
  ApiGetStockAdjustmentLines,
  ApiGetStockAdjustmentLinesByLotTable,
  ApiGetStockAdjustmentLinesTable,
  ApiGetStockAdjustmentLotDetail,
  ApiGetStockAdjustmentLots,
  ApiGetStockAdjustmentTable,
  ApiGetStockAdjustmentTree,
} from './docs/stock-adjustments-gateway.docs';
import { StockAdjustmentsGatewayService } from './services/stock-adjustments-gateway.service';

@ApiTags('Commerce - Stock Adjustments')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(SITE_STOCK_ADJUSTMENTS.featureCode)
@Controller('site/stock-adjustments')
export class StockAdjustmentsGatewayController {
  private readonly logger = new Logger(StockAdjustmentsGatewayController.name);

  constructor(private readonly service: StockAdjustmentsGatewayService) {}

  // Creates a draft stock adjustment of an item at the site
  @Post()
  @RequirePermission(SITE_STOCK_ADJUSTMENTS.add)
  @HttpCode(HttpStatus.CREATED)
  async create(@Body() dto: CreateStockAdjustmentDto): Promise<CreateResponseDto<StockAdjustmentResponseDto>> {
    this.logger.log('POST /commerce-api/site/stock-adjustments');
    return this.service.create(dto);
  }

  // Adds a draft lot to an opening stock adjustment
  @Post(':id/lots')
  @RequirePermission(SITE_STOCK_ADJUSTMENTS.edit)
  @HttpCode(HttpStatus.CREATED)
  addLot(
    @Param('id') id: string,
    @Body() dto: AddStockAdjustmentLotDto,
  ): Promise<CreateResponseDto<CreatedStockAdjustmentLotResponseDto>> {
    this.logger.log(`POST /commerce-api/site/stock-adjustments/${id}/lots`);
    return this.service.addLot(id, dto);
  }

  // Adds a line to an opening stock adjustment
  @Post(':id/opening-lines')
  @RequirePermission(SITE_STOCK_ADJUSTMENTS.edit)
  @HttpCode(HttpStatus.CREATED)
  addOpeningLine(
    @Param('id') id: string,
    @Body() dto: AddOpeningStockAdjustmentLineDto,
  ): Promise<CreateResponseDto<StockAdjustmentLineResponseDto>> {
    this.logger.log(`POST /commerce-api/site/stock-adjustments/${id}/opening-lines`);
    return this.service.addOpeningLine(id, dto);
  }

  // Adds a line changing an existing quant to a stock adjustment
  @Post(':id/change-lines')
  @RequirePermission(SITE_STOCK_ADJUSTMENTS.edit)
  @HttpCode(HttpStatus.CREATED)
  addChangeLine(
    @Param('id') id: string,
    @Body() dto: AddChangeStockAdjustmentLineDto,
  ): Promise<CreateResponseDto<StockAdjustmentLineResponseDto>> {
    this.logger.log(`POST /commerce-api/site/stock-adjustments/${id}/change-lines`);
    return this.service.addChangeLine(id, dto);
  }

  // Registers a serial on a stock adjustment line
  @Post(':id/lines/:lineId/items')
  @RequirePermission(SITE_STOCK_ADJUSTMENTS.edit)
  @HttpCode(HttpStatus.CREATED)
  @ApiAddStockAdjustmentLineItem()
  addLineItem(
    @Param('id') id: string,
    @Param('lineId') lineId: string,
    @Body() dto: AddStockAdjustmentLineItemDto,
  ): Promise<CreateResponseDto<StockAdjustmentLineItemResponseDto>> {
    this.logger.log(`POST /commerce-api/site/stock-adjustments/${id}/lines/${lineId}/items`);
    return this.service.addLineItem(id, lineId, dto);
  }

  // Changes a draft stock adjustment's reason or opening stock unit cost
  @Patch(':id')
  @RequirePermission(SITE_STOCK_ADJUSTMENTS.edit)
  update(@Param('id') id: string, @Body() dto: UpdateStockAdjustmentDto): Promise<StockAdjustmentResponseDto> {
    this.logger.log(`PATCH /commerce-api/site/stock-adjustments/${id}`);
    return this.service.update(id, dto);
  }

  // Changes a draft lot of a stock adjustment
  @Patch(':id/lots/:lotId')
  @RequirePermission(SITE_STOCK_ADJUSTMENTS.edit)
  updateLot(
    @Param('id') id: string,
    @Param('lotId') lotId: string,
    @Body() dto: UpdateStockAdjustmentLotDto,
  ): Promise<StockAdjustmentLotResponseDto> {
    this.logger.log(`PATCH /commerce-api/site/stock-adjustments/${id}/lots/${lotId}`);
    return this.service.updateLot(id, lotId, dto);
  }

  // Changes a line of an opening stock adjustment
  @Patch(':id/opening-lines/:lineId')
  @RequirePermission(SITE_STOCK_ADJUSTMENTS.edit)
  updateOpeningLine(
    @Param('id') id: string,
    @Param('lineId') lineId: string,
    @Body() dto: UpdateOpeningStockAdjustmentLineDto,
  ): Promise<StockAdjustmentLineResponseDto> {
    this.logger.log(`PATCH /commerce-api/site/stock-adjustments/${id}/opening-lines/${lineId}`);
    return this.service.updateOpeningLine(id, lineId, dto);
  }

  // Changes a line of a stock adjustment that changes an existing quant
  @Patch(':id/change-lines/:lineId')
  @RequirePermission(SITE_STOCK_ADJUSTMENTS.edit)
  updateChangeLine(
    @Param('id') id: string,
    @Param('lineId') lineId: string,
    @Body() dto: UpdateChangeStockAdjustmentLineDto,
  ): Promise<StockAdjustmentLineResponseDto> {
    this.logger.log(`PATCH /commerce-api/site/stock-adjustments/${id}/change-lines/${lineId}`);
    return this.service.updateChangeLine(id, lineId, dto);
  }

  // Changes a serial registered on a stock adjustment line
  @Patch(':id/lines/:lineId/items/:itemId')
  @RequirePermission(SITE_STOCK_ADJUSTMENTS.edit)
  updateLineItem(
    @Param('id') id: string,
    @Param('lineId') lineId: string,
    @Param('itemId') itemId: string,
    @Body() dto: UpdateStockAdjustmentLineItemDto,
  ): Promise<StockAdjustmentLineItemResponseDto> {
    this.logger.log(`PATCH /commerce-api/site/stock-adjustments/${id}/lines/${lineId}/items/${itemId}`);
    return this.service.updateLineItem(id, lineId, itemId, dto);
  }

  // Publishes a draft stock adjustment, moving the site's stock by its lines
  @Post(':id/publish')
  @RequirePermission(SITE_STOCK_ADJUSTMENTS.publish)
  publish(@Param('id') id: string): Promise<StockAdjustmentResponseDto> {
    this.logger.log(`POST /commerce-api/site/stock-adjustments/${id}/publish`);
    return this.service.publish(id);
  }

  // Returns one stock adjustment
  @Get(':id')
  @RequirePermission(SITE_STOCK_ADJUSTMENTS.view)
  @ApiFindStockAdjustmentById()
  findById(@Param('id') id: string): Promise<StockAdjustmentResponseDto> {
    this.logger.log(`GET /commerce-api/site/stock-adjustments/${id}`);
    return this.service.findById(id);
  }

  // Returns one line of a stock adjustment
  @Get(':id/lines/:lineId')
  @RequirePermission(SITE_STOCK_ADJUSTMENTS.view)
  @ApiGetStockAdjustmentLine()
  getLineById(@Param('id') id: string, @Param('lineId') lineId: string): Promise<StockAdjustmentLineResponseDto> {
    this.logger.log(`GET /commerce-api/site/stock-adjustments/${id}/lines/${lineId}`);
    return this.service.findLineById(id, lineId);
  }

  // Returns the site's stock adjustments for the data table
  @Get('table')
  @RequirePermission(SITE_STOCK_ADJUSTMENTS.view)
  @ApiGetStockAdjustmentTable()
  getStockAdjustmentTable(@UserId() userId: string): Promise<StockAdjustmentTableResponseDto> {
    this.logger.log('GET /commerce-api/site/stock-adjustments/table');
    return this.service.findForTable(userId);
  }

  // Returns a stock adjustment's lines for the data table
  @Get(':id/lines/table')
  @RequirePermission(SITE_STOCK_ADJUSTMENTS.view)
  @ApiGetStockAdjustmentLinesTable()
  getLinesTable(@Param('id') id: string, @UserId() userId: string): Promise<StockAdjustmentLineTableResponseDto> {
    this.logger.log(`GET /commerce-api/site/stock-adjustments/${id}/lines/table`);
    return this.service.findLinesTable(id, userId);
  }

  // Returns one lot's lines of a stock adjustment for the data table
  @Get(':id/lots/:lotId/lines/table')
  @RequirePermission(SITE_STOCK_ADJUSTMENTS.view)
  @ApiGetStockAdjustmentLinesByLotTable()
  getLinesByLotTable(
    @Param('id') id: string,
    @Param('lotId') lotId: string,
    @UserId() userId: string,
  ): Promise<StockAdjustmentLineTableResponseDto> {
    this.logger.log(`GET /commerce-api/site/stock-adjustments/${id}/lots/${lotId}/lines/table`);
    return this.service.findLinesByLotTable(id, lotId, userId);
  }

  // Returns the serials registered on a stock adjustment line, for the data table
  @Get(':id/lines/:lineId/items/table')
  @RequirePermission(SITE_STOCK_ADJUSTMENTS.view)
  getLineItemsTable(
    @Param('id') id: string,
    @Param('lineId') lineId: string,
    @UserId() userId: string,
  ): Promise<StockAdjustmentLineItemTableResponseDto> {
    this.logger.log(`GET /commerce-api/site/stock-adjustments/${id}/lines/${lineId}/items/table`);
    return this.service.findLineItemsTable(id, lineId, userId);
  }

  // Returns the lots of a stock adjustment
  @Get(':id/lots')
  @RequirePermission(SITE_STOCK_ADJUSTMENTS.view)
  @ApiGetStockAdjustmentLots()
  getLots(@Param('id') id: string): Promise<StockAdjustmentLotResponseDto[]> {
    this.logger.log(`GET /commerce-api/site/stock-adjustments/${id}/lots`);
    return this.service.findLots(id);
  }

  // Returns one lot of a stock adjustment
  @Get(':id/lots/:lotId/detail')
  @RequirePermission(SITE_STOCK_ADJUSTMENTS.view)
  @ApiGetStockAdjustmentLotDetail()
  getLotDetail(@Param('id') id: string, @Param('lotId') lotId: string): Promise<StockAdjustmentLotDetailResponseDto> {
    this.logger.log(`GET /commerce-api/site/stock-adjustments/${id}/lots/${lotId}/detail`);
    return this.service.findLotDetail(id, lotId);
  }

  // Returns a stock adjustment's lots with their lines as a tree
  @Get(':id/tree')
  @RequirePermission(SITE_STOCK_ADJUSTMENTS.view)
  @ApiGetStockAdjustmentTree()
  getTree(@Param('id') id: string): Promise<StockAdjustmentTreeNodeResponseDto[]> {
    this.logger.log(`GET /commerce-api/site/stock-adjustments/${id}/tree`);
    return this.service.findTree(id);
  }

  // Returns every line of a stock adjustment
  @Get(':id/lines')
  @RequirePermission(SITE_STOCK_ADJUSTMENTS.view)
  @ApiGetStockAdjustmentLines()
  getLines(@Param('id') id: string): Promise<StockAdjustmentLineResponseDto[]> {
    this.logger.log(`GET /commerce-api/site/stock-adjustments/${id}/lines`);
    return this.service.findLines(id);
  }

  // Counts an adjustment's lines and draft lots, for its Breakdown tab
  @Get(':id/counts')
  @RequirePermission(SITE_STOCK_ADJUSTMENTS.view)
  @ApiFindStockAdjustmentCounts()
  findCounts(@Param('id') id: string): Promise<StockAdjustmentCountsResponseDto> {
    this.logger.log(`GET /commerce-api/site/stock-adjustments/${id}/counts`);
    return this.service.findCounts(id);
  }

  // Deletes a draft stock adjustment
  @Delete(':id')
  @RequirePermission(SITE_STOCK_ADJUSTMENTS.delete)
  delete(@Param('id') id: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/site/stock-adjustments/${id}`);
    return this.service.delete(id);
  }

  // Removes a draft lot from a stock adjustment
  @Delete(':id/lots/:lotId')
  @RequirePermission(SITE_STOCK_ADJUSTMENTS.edit)
  removeLot(@Param('id') id: string, @Param('lotId') lotId: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/site/stock-adjustments/${id}/lots/${lotId}`);
    return this.service.removeLot(id, lotId);
  }

  // Removes a line from a stock adjustment
  @Delete(':id/lines/:lineId')
  @RequirePermission(SITE_STOCK_ADJUSTMENTS.edit)
  removeLine(@Param('id') id: string, @Param('lineId') lineId: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/site/stock-adjustments/${id}/lines/${lineId}`);
    return this.service.removeLine(id, lineId);
  }

  // Removes a serial from a stock adjustment line
  @Delete(':id/lines/:lineId/items/:itemId')
  @RequirePermission(SITE_STOCK_ADJUSTMENTS.edit)
  removeLineItem(
    @Param('id') id: string,
    @Param('lineId') lineId: string,
    @Param('itemId') itemId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/site/stock-adjustments/${id}/lines/${lineId}/items/${itemId}`);
    return this.service.removeLineItem(id, lineId, itemId);
  }
}
