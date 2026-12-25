import { DivisionDto } from '@domain/organization/dto/entity/division.dto';
import { CreateDivisionInternalDto } from '@domain/organization/dto/request/create-division-internal.dto';
import { SetActiveInternalDto } from '@domain/organization/dto/request/set-active-internal.dto';
import { UpdateDivisionInternalDto } from '@domain/organization/dto/request/update-division-internal.dto';
import { ReorderInternalDto } from '@domain/sales-organization/dto/request/reorder-internal.dto';
import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Logger, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthType, Require } from '@vritti/api-sdk/auth';
import { pluralize } from '@vritti/api-sdk/pluralize';
import { SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { SelectQueryResult } from '@vritti/api-sdk/select';
import { OrgId } from '@/security/decorators/org-id.decorator';
import {
  ApiCreateDivision,
  ApiDeleteDivision,
  ApiGetDivision,
  ApiListDivisions,
  ApiReorderDivisions,
  ApiSelectDivisions,
  ApiSetDivisionActive,
  ApiUpdateDivision,
} from './docs/division.docs';
import { DivisionSelectQueryDto } from './dto/request/division-select-query.dto';
import { DivisionService } from './services/division-api.service';

@ApiTags('Divisions')
@Controller('divisions/internal')
@Require(AuthType.Cloud)
export class DivisionController {
  private readonly logger = new Logger(DivisionController.name);

  constructor(private readonly divisionApiService: DivisionService) {}

  // Creates a division of the organization
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiCreateDivision()
  async create(@OrgId() orgId: string, @Body() dto: CreateDivisionInternalDto): Promise<DivisionDto> {
    this.logger.log(`POST /divisions/internal — "${dto.name}" for org ${orgId}`);
    return this.divisionApiService.create(orgId, dto);
  }

  // Updates a division
  @Patch(':id')
  @ApiUpdateDivision()
  async update(@Param('id') id: string, @Body() dto: UpdateDivisionInternalDto): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /divisions/internal/${id}`);
    return this.divisionApiService.update(id, dto);
  }

  // Marks a division active or inactive
  @Patch(':id/active')
  @ApiSetDivisionActive()
  async setActive(@Param('id') id: string, @Body() dto: SetActiveInternalDto): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /divisions/internal/${id}/active`);
    return this.divisionApiService.setActive(id, dto.isActive);
  }

  // Reorders the organization's divisions
  @Patch('reorder')
  @ApiReorderDivisions()
  async reorder(@OrgId() orgId: string, @Body() dto: ReorderInternalDto): Promise<SuccessResponseDto> {
    this.logger.log(
      `PATCH /divisions/internal/reorder — ${pluralize('division', dto.ids.length, true)} for org ${orgId}`,
    );
    return this.divisionApiService.reorder(orgId, dto.ids);
  }

  // Returns a single division
  @Get(':id')
  @ApiGetDivision()
  async findById(@Param('id') id: string): Promise<DivisionDto> {
    this.logger.log(`GET /divisions/internal/${id}`);
    return this.divisionApiService.findById(id);
  }

  // Lists the organization's divisions
  @Get()
  @ApiListDivisions()
  async list(@OrgId() orgId: string): Promise<DivisionDto[]> {
    this.logger.log(`GET /divisions/internal — org ${orgId}`);
    return this.divisionApiService.findByOrg(orgId);
  }

  // Returns the organization's active divisions as select options
  @Get('select')
  @ApiSelectDivisions()
  async findForSelect(@Query() query: DivisionSelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log('GET /divisions/internal/select');
    return this.divisionApiService.findForSelect(query);
  }

  // Deletes a division
  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiDeleteDivision()
  async remove(@Param('id') id: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /divisions/internal/${id}`);
    return this.divisionApiService.remove(id);
  }
}
