import { CreatePurchasingGroupDto } from '@commerce/purchasing-groups/dto/request/create-purchasing-group.dto';
import { SetPurchasingGroupActiveDto } from '@commerce/purchasing-groups/dto/request/set-purchasing-group-active.dto';
import { UpdatePurchasingGroupDto } from '@commerce/purchasing-groups/dto/request/update-purchasing-group.dto';
import type { CreatedPurchasingGroupResponseDto } from '@commerce/purchasing-groups/dto/response/created-purchasing-group-response.dto';
import type { PurchasingGroupResponseDto } from '@commerce/purchasing-groups/dto/response/purchasing-group-response.dto';
import type { PurchasingGroupTableResponseDto } from '@commerce/purchasing-groups/dto/response/purchasing-group-table-response.dto';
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
import { ORG_PURCHASING_GROUPS } from '@vritti/commerce-permissions/purchasing-groups';
import { SessionTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import {
  ApiCreatePurchasingGroup,
  ApiDeletePurchasingGroup,
  ApiFindForTablePurchasingGroups,
  ApiFindPurchasingGroupById,
  ApiSetPurchasingGroupActive,
  ApiUpdatePurchasingGroup,
} from './docs/purchasing-groups-gateway.docs';
import { PurchasingGroupsGatewayService } from './services/purchasing-groups-gateway.service';

@ApiTags('Commerce - Purchasing Groups')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(ORG_PURCHASING_GROUPS.featureCode)
@Controller('org/purchasing-groups')
export class PurchasingGroupsGatewayController {
  private readonly logger = new Logger(PurchasingGroupsGatewayController.name);

  constructor(private readonly service: PurchasingGroupsGatewayService) {}

  // Creates a purchasing group
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(ORG_PURCHASING_GROUPS.add)
  @ApiCreatePurchasingGroup()
  create(@Body() dto: CreatePurchasingGroupDto): Promise<CreateResponseDto<CreatedPurchasingGroupResponseDto>> {
    this.logger.log('POST /commerce-api/org/purchasing-groups');
    return this.service.create(dto);
  }

  // Updates a purchasing group's code, name or contact details
  @Patch(':id')
  @RequirePermission(ORG_PURCHASING_GROUPS.edit)
  @ApiUpdatePurchasingGroup()
  update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdatePurchasingGroupDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/purchasing-groups/${id}`);
    return this.service.update(id, dto);
  }

  // Activates or deactivates a purchasing group
  @Patch(':id/active')
  @RequirePermission(ORG_PURCHASING_GROUPS.toggle)
  @ApiSetPurchasingGroupActive()
  setActive(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: SetPurchasingGroupActiveDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/purchasing-groups/${id}/active`);
    return this.service.setActive(id, dto.isActive);
  }

  // Returns a purchasing group with what uses it
  @Get(':id')
  @RequirePermission(ORG_PURCHASING_GROUPS.view)
  @ApiFindPurchasingGroupById()
  findById(@Param('id', new ParseUUIDPipe()) id: string): Promise<PurchasingGroupResponseDto> {
    this.logger.log(`GET /commerce-api/org/purchasing-groups/${id}`);
    return this.service.findById(id);
  }

  // Returns paginated purchasing groups for the data table
  @Get('table')
  @RequirePermission(ORG_PURCHASING_GROUPS.view)
  @ApiFindForTablePurchasingGroups()
  getTable(@UserId() userId: string): Promise<PurchasingGroupTableResponseDto> {
    this.logger.log('GET /commerce-api/org/purchasing-groups/table');
    return this.service.findForTable(userId);
  }

  // Deletes a purchasing group nothing uses yet
  @Delete(':id')
  @RequirePermission(ORG_PURCHASING_GROUPS.delete)
  @ApiDeletePurchasingGroup()
  delete(@Param('id', new ParseUUIDPipe()) id: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/org/purchasing-groups/${id}`);
    return this.service.delete(id);
  }
}
