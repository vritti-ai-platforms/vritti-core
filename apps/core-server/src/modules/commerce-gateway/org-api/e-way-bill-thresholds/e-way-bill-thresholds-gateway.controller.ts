import { CreateEWayBillThresholdDto } from '@commerce/e-way-bill-thresholds/dto/request/create-e-way-bill-threshold.dto';
import { UpdateEWayBillThresholdDto } from '@commerce/e-way-bill-thresholds/dto/request/update-e-way-bill-threshold.dto';
import type {
  CreatedEWayBillThresholdResponseDto,
  EWayBillThresholdDefaultResponseDto,
} from '@commerce/e-way-bill-thresholds/dto/response/e-way-bill-threshold-response.dto';
import type { EWayBillThresholdTableResponseDto } from '@commerce/e-way-bill-thresholds/dto/response/e-way-bill-threshold-table-response.dto';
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
import { ORG_STOCK_TRANSFERS } from '@vritti/commerce-permissions/stock-transfers';
import { SessionTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import {
  ApiCreate,
  ApiDelete,
  ApiFindDefault,
  ApiGetTable,
  ApiUpdate,
} from './docs/e-way-bill-thresholds-gateway.docs';
import { EWayBillThresholdsGatewayService } from './services/e-way-bill-thresholds-gateway.service';

@ApiTags('Commerce - E-Way Bill Thresholds')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(ORG_STOCK_TRANSFERS.featureCode)
@Controller('org/e-way-bill-thresholds')
export class EWayBillThresholdsGatewayController {
  private readonly logger = new Logger(EWayBillThresholdsGatewayController.name);

  constructor(private readonly service: EWayBillThresholdsGatewayService) {}

  // Sets a state's own e-way bill threshold
  @Post()
  @RequirePermission(ORG_STOCK_TRANSFERS.settings.edit)
  @HttpCode(HttpStatus.CREATED)
  @ApiCreate()
  create(@Body() dto: CreateEWayBillThresholdDto): Promise<CreateResponseDto<CreatedEWayBillThresholdResponseDto>> {
    this.logger.log('POST /commerce-api/org/e-way-bill-thresholds');
    return this.service.create(dto);
  }

  // Changes a state's threshold
  @Patch(':id')
  @RequirePermission(ORG_STOCK_TRANSFERS.settings.edit)
  @ApiUpdate()
  update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateEWayBillThresholdDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/e-way-bill-thresholds/${id}`);
    return this.service.update(id, dto);
  }

  // Returns one page of the states with their own thresholds
  @Get('table')
  @RequirePermission(ORG_STOCK_TRANSFERS.settings.view)
  @ApiGetTable()
  getTable(@UserId() userId: string): Promise<EWayBillThresholdTableResponseDto> {
    this.logger.log('GET /commerce-api/org/e-way-bill-thresholds/table');
    return this.service.findForTable(userId);
  }

  // Returns the threshold a state without its own uses
  @Get('default')
  @RequirePermission(ORG_STOCK_TRANSFERS.settings.view)
  @ApiFindDefault()
  findDefault(): Promise<EWayBillThresholdDefaultResponseDto> {
    this.logger.log('GET /commerce-api/org/e-way-bill-thresholds/default');
    return this.service.findDefault();
  }

  // Removes a state's own threshold
  @Delete(':id')
  @RequirePermission(ORG_STOCK_TRANSFERS.settings.edit)
  @ApiDelete()
  delete(@Param('id', new ParseUUIDPipe()) id: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/org/e-way-bill-thresholds/${id}`);
    return this.service.delete(id);
  }
}
