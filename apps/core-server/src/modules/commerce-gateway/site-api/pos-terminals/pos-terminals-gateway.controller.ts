import { CreatePosTerminalDto } from '@commerce/pos-terminals/dto/request/create-pos-terminal.dto';
import { UpdatePosTerminalDto } from '@commerce/pos-terminals/dto/request/update-pos-terminal.dto';
import type { CreatedPosTerminalResponseDto } from '@commerce/pos-terminals/dto/response/created-pos-terminal-response.dto';
import type { PosTerminalResponseDto } from '@commerce/pos-terminals/dto/response/pos-terminal-response.dto';
import type { PosTerminalTableResponseDto } from '@commerce/pos-terminals/dto/response/pos-terminal-table-response.dto';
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
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthType, Require, UserId } from '@vritti/api-sdk/auth';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { SelectOptionsQueryDto, type SelectQueryResult } from '@vritti/api-sdk/select';
import { SITE_POS_TERMINALS } from '@vritti/commerce-permissions/pos-terminals';
import { SessionTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import {
  ApiCreate,
  ApiDelete,
  ApiFindById,
  ApiSelectLocations,
  ApiTable,
  ApiUpdate,
} from './docs/pos-terminals-gateway.docs';
import { PosTerminalsGatewayService } from './services/pos-terminals-gateway.service';

@ApiTags('Commerce - POS Terminals')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(SITE_POS_TERMINALS.featureCode)
@Controller('site/pos-terminals')
export class PosTerminalsGatewayController {
  private readonly logger = new Logger(PosTerminalsGatewayController.name);

  constructor(private readonly posTerminalsGatewayService: PosTerminalsGatewayService) {}

  // Creates a new POS terminal
  @Post()
  @RequirePermission(SITE_POS_TERMINALS.add)
  @HttpCode(HttpStatus.CREATED)
  @ApiCreate()
  create(@Body() dto: CreatePosTerminalDto): Promise<CreateResponseDto<CreatedPosTerminalResponseDto>> {
    this.logger.log('POST /commerce-api/site/pos-terminals');
    return this.posTerminalsGatewayService.create(dto);
  }

  // Updates an existing POS terminal
  @Patch(':id')
  @RequirePermission(SITE_POS_TERMINALS.edit)
  @ApiUpdate()
  update(@Param('id', new ParseUUIDPipe()) id: string, @Body() dto: UpdatePosTerminalDto): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/site/pos-terminals/${id}`);
    return this.posTerminalsGatewayService.update(id, dto);
  }

  // Returns a single POS terminal by ID
  @Get(':id')
  @RequirePermission(SITE_POS_TERMINALS.view)
  @ApiFindById()
  findById(@Param('id', new ParseUUIDPipe()) id: string): Promise<PosTerminalResponseDto> {
    this.logger.log(`GET /commerce-api/site/pos-terminals/${id}`);
    return this.posTerminalsGatewayService.findById(id);
  }

  // Returns paginated POS terminals for the data table with server-stored state
  @Get('table')
  @RequirePermission(SITE_POS_TERMINALS.view)
  @ApiTable()
  table(@UserId() userId: string): Promise<PosTerminalTableResponseDto> {
    this.logger.log('GET /commerce-api/site/pos-terminals/table');
    return this.posTerminalsGatewayService.findForTable(userId);
  }

  // Returns POS-role storage location options for select dropdowns
  @Get('locations/select')
  @RequirePermission(SITE_POS_TERMINALS.view)
  @ApiSelectLocations()
  selectLocations(@Query() query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    this.logger.log('GET /commerce-api/site/pos-terminals/locations/select');
    return this.posTerminalsGatewayService.selectPosLocations(query);
  }

  // Deletes a POS terminal
  @Delete(':id')
  @RequirePermission(SITE_POS_TERMINALS.delete)
  @ApiDelete()
  delete(@Param('id', new ParseUUIDPipe()) id: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/site/pos-terminals/${id}`);
    return this.posTerminalsGatewayService.delete(id);
  }
}
