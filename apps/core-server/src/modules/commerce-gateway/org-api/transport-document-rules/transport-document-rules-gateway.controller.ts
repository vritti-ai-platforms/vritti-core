import { CreateTransportDocumentRuleDto } from '@commerce/transport-document-rules/dto/request/create-transport-document-rule.dto';
import { UpdateTransportDocumentRuleDto } from '@commerce/transport-document-rules/dto/request/update-transport-document-rule.dto';
import type { CreatedTransportDocumentRuleResponseDto } from '@commerce/transport-document-rules/dto/response/transport-document-rule-response.dto';
import type { TransportDocumentRuleTableResponseDto } from '@commerce/transport-document-rules/dto/response/transport-document-rule-table-response.dto';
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
import { ApiCreate, ApiDelete, ApiGetTable, ApiUpdate } from './docs/transport-document-rules-gateway.docs';
import { TransportDocumentRulesGatewayService } from './services/transport-document-rules-gateway.service';

@ApiTags('Commerce - Transport Document Rules')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(ORG_STOCK_TRANSFERS.featureCode)
@Controller('org/transport-document-rules')
export class TransportDocumentRulesGatewayController {
  private readonly logger = new Logger(TransportDocumentRulesGatewayController.name);

  constructor(private readonly service: TransportDocumentRulesGatewayService) {}

  // Sets the document goods sent from a country or one of its regions travel with
  @Post()
  @RequirePermission(ORG_STOCK_TRANSFERS.settings.edit)
  @HttpCode(HttpStatus.CREATED)
  @ApiCreate()
  create(
    @Body() dto: CreateTransportDocumentRuleDto,
  ): Promise<CreateResponseDto<CreatedTransportDocumentRuleResponseDto>> {
    this.logger.log('POST /commerce-api/org/transport-document-rules');
    return this.service.create(dto);
  }

  // Changes a rule's document name and threshold
  @Patch(':id')
  @RequirePermission(ORG_STOCK_TRANSFERS.settings.edit)
  @ApiUpdate()
  update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateTransportDocumentRuleDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/transport-document-rules/${id}`);
    return this.service.update(id, dto);
  }

  // Returns one page of the rules
  @Get('table')
  @RequirePermission(ORG_STOCK_TRANSFERS.settings.view)
  @ApiGetTable()
  getTable(@UserId() userId: string): Promise<TransportDocumentRuleTableResponseDto> {
    this.logger.log('GET /commerce-api/org/transport-document-rules/table');
    return this.service.findForTable(userId);
  }

  // Removes a rule
  @Delete(':id')
  @RequirePermission(ORG_STOCK_TRANSFERS.settings.edit)
  @ApiDelete()
  delete(@Param('id', new ParseUUIDPipe()) id: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/org/transport-document-rules/${id}`);
    return this.service.delete(id);
  }
}
