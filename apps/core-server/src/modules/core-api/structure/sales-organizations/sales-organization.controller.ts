import { DeliveringSiteDto } from '@domain/sales-organization/dto/entity/delivering-site.dto';
import { SalesAreaDto } from '@domain/sales-organization/dto/entity/sales-area.dto';
import { SalesOrganizationDto } from '@domain/sales-organization/dto/entity/sales-organization.dto';
import { SalesOrganizationChannelDto } from '@domain/sales-organization/dto/entity/sales-organization-channel.dto';
import { SalesOrganizationDivisionDto } from '@domain/sales-organization/dto/entity/sales-organization-division.dto';
import { AddDeliveringSiteInternalDto } from '@domain/sales-organization/dto/request/add-delivering-site-internal.dto';
import { CreateSalesAreaInternalDto } from '@domain/sales-organization/dto/request/create-sales-area-internal.dto';
import { CreateSalesOrganizationInternalDto } from '@domain/sales-organization/dto/request/create-sales-organization-internal.dto';
import { ReorderInternalDto } from '@domain/sales-organization/dto/request/reorder-internal.dto';
import { SetActiveInternalDto } from '@domain/sales-organization/dto/request/set-active-internal.dto';
import { SetSalesOrganizationChannelsInternalDto } from '@domain/sales-organization/dto/request/set-sales-organization-channels-internal.dto';
import { SetSalesOrganizationDivisionsInternalDto } from '@domain/sales-organization/dto/request/set-sales-organization-divisions-internal.dto';
import { UpdateSalesOrganizationInternalDto } from '@domain/sales-organization/dto/request/update-sales-organization-internal.dto';
import type { AssignmentWithNames } from '@domain/user-role/repositories/user-role-assignment.repository';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Logger,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthType, Require } from '@vritti/api-sdk/auth';
import { pluralize } from '@vritti/api-sdk/pluralize';
import { SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { SelectQueryResult } from '@vritti/api-sdk/select';
import { OrgId } from '@/security/decorators/org-id.decorator';
import { SetFeatureLocksInternalDto } from '../dto/request/set-feature-locks-internal.dto';
import type { FeatureLocksResponseDto } from '../dto/response/feature-locks-response.dto';
import {
  ApiAddDeliveringSite,
  ApiCreateSalesArea,
  ApiCreateSalesOrganization,
  ApiDeleteSalesArea,
  ApiDeleteSalesOrganization,
  ApiGetSalesArea,
  ApiGetSalesOrganization,
  ApiGetSalesOrganizationLocks,
  ApiListDeliveringSites,
  ApiListSalesAreas,
  ApiListSalesOrganizationChannels,
  ApiListSalesOrganizationDivisions,
  ApiListSalesOrganizationRoleAssignments,
  ApiListSalesOrganizations,
  ApiRemoveDeliveringSite,
  ApiReorderSalesOrganizations,
  ApiSelectSalesAreas,
  ApiSelectSalesOrganizations,
  ApiSetSalesAreaActive,
  ApiSetSalesOrganizationActive,
  ApiSetSalesOrganizationChannels,
  ApiSetSalesOrganizationDivisions,
  ApiSetSalesOrganizationLocks,
  ApiUpdateSalesOrganization,
} from './docs/sales-organization.docs';
import { SalesAreaSelectQueryDto } from './dto/request/sales-area-select-query.dto';
import { SalesOrganizationSelectQueryDto } from './dto/request/sales-organization-select-query.dto';
import { SalesOrganizationService } from './services/sales-organization-api.service';

@ApiTags('Sales Organizations')
@Controller('sales-organizations/internal')
@Require(AuthType.Cloud)
export class SalesOrganizationController {
  private readonly logger = new Logger(SalesOrganizationController.name);

  constructor(private readonly salesOrganizationApiService: SalesOrganizationService) {}

  // Creates a sales organization of a legal entity
  @Post()
  @ApiCreateSalesOrganization()
  async create(@OrgId() orgId: string, @Body() dto: CreateSalesOrganizationInternalDto): Promise<SalesOrganizationDto> {
    this.logger.log(`POST /sales-organizations/internal — "${dto.name}" for org ${orgId}`);
    return this.salesOrganizationApiService.create(orgId, dto);
  }

  // Creates a sales area of a sales organization
  @Post(':id/sales-areas')
  @HttpCode(HttpStatus.CREATED)
  @ApiCreateSalesArea()
  async createSalesArea(@Param('id') id: string, @Body() dto: CreateSalesAreaInternalDto): Promise<SalesAreaDto> {
    this.logger.log(`POST /sales-organizations/internal/${id}/sales-areas`);
    return this.salesOrganizationApiService.createSalesArea(id, dto);
  }

  // Allows a site to ship for one of a sales organization's channels
  @Post(':id/channels/:channelId/sites')
  @HttpCode(HttpStatus.CREATED)
  @ApiAddDeliveringSite()
  async addDeliveringSite(
    @Param('id') id: string,
    @Param('channelId') channelId: string,
    @Body() dto: AddDeliveringSiteInternalDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`POST /sales-organizations/internal/${id}/channels/${channelId}/sites — site ${dto.siteId}`);
    return this.salesOrganizationApiService.addDeliveringSite(id, channelId, dto);
  }

  // Updates a sales organization
  @Patch(':id')
  @ApiUpdateSalesOrganization()
  async update(@Param('id') id: string, @Body() dto: UpdateSalesOrganizationInternalDto): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /sales-organizations/internal/${id}`);
    return this.salesOrganizationApiService.update(id, dto);
  }

  // Marks a sales organization active or inactive
  @Patch(':id/active')
  @ApiSetSalesOrganizationActive()
  async setActive(@Param('id') id: string, @Body() dto: SetActiveInternalDto): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /sales-organizations/internal/${id}/active`);
    return this.salesOrganizationApiService.setActive(id, dto.isActive);
  }

  // Marks a sales area active or inactive
  @Patch(':id/sales-areas/:areaId/active')
  @ApiSetSalesAreaActive()
  async setSalesAreaActive(
    @Param('id') id: string,
    @Param('areaId') areaId: string,
    @Body() dto: SetActiveInternalDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /sales-organizations/internal/${id}/sales-areas/${areaId}/active`);
    return this.salesOrganizationApiService.setSalesAreaActive(id, areaId, dto.isActive);
  }

  // Replaces the divisions a sales organization sells
  @Put(':id/divisions')
  @ApiSetSalesOrganizationDivisions()
  async setDivisions(
    @Param('id') id: string,
    @Body() dto: SetSalesOrganizationDivisionsInternalDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PUT /sales-organizations/internal/${id}/divisions`);
    return this.salesOrganizationApiService.setDivisions(id, dto.divisionIds);
  }

  // Replaces the channels a sales organization sells through
  @Put(':id/channels')
  @ApiSetSalesOrganizationChannels()
  async setChannels(
    @Param('id') id: string,
    @Body() dto: SetSalesOrganizationChannelsInternalDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PUT /sales-organizations/internal/${id}/channels`);
    return this.salesOrganizationApiService.setChannels(id, dto.distributionChannelIds);
  }

  // Replaces the sales organization's feature lock deny-list
  @Put(':id/locks')
  @ApiSetSalesOrganizationLocks()
  async setLocks(@Param('id') id: string, @Body() dto: SetFeatureLocksInternalDto): Promise<SuccessResponseDto> {
    this.logger.log(`PUT /sales-organizations/internal/${id}/locks`);
    return this.salesOrganizationApiService.setFeatureLocks(id, dto);
  }

  // Reorders the organization's sales organizations
  @Patch('reorder')
  @ApiReorderSalesOrganizations()
  async reorder(@OrgId() orgId: string, @Body() dto: ReorderInternalDto): Promise<SuccessResponseDto> {
    this.logger.log(
      `PATCH /sales-organizations/internal/reorder — ${pluralize('sales organization', dto.ids.length, true)} for org ${orgId}`,
    );
    return this.salesOrganizationApiService.reorder(orgId, dto.ids);
  }

  // Returns a single sales organization
  @Get(':id')
  @ApiGetSalesOrganization()
  async findById(@Param('id') id: string): Promise<SalesOrganizationDto> {
    this.logger.log(`GET /sales-organizations/internal/${id}`);
    return this.salesOrganizationApiService.findById(id);
  }

  // Returns one sales area of a sales organization
  @Get(':id/sales-areas/:areaId')
  @ApiGetSalesArea()
  async findSalesAreaById(@Param('id') id: string, @Param('areaId') areaId: string): Promise<SalesAreaDto> {
    this.logger.log(`GET /sales-organizations/internal/${id}/sales-areas/${areaId}`);
    return this.salesOrganizationApiService.findSalesAreaById(id, areaId);
  }

  // Lists the organization's sales organizations
  @Get()
  @ApiListSalesOrganizations()
  async list(@OrgId() orgId: string): Promise<SalesOrganizationDto[]> {
    this.logger.log(`GET /sales-organizations/internal for org ${orgId}`);
    return this.salesOrganizationApiService.findByOrg(orgId);
  }

  // Returns sales organizations as select options
  @Get('select')
  @ApiSelectSalesOrganizations()
  async findForSelect(@Query() query: SalesOrganizationSelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log('GET /sales-organizations/internal/select');
    return this.salesOrganizationApiService.findForSelect(query);
  }

  // Returns active sales areas as select options
  @Get('sales-areas/select')
  @ApiSelectSalesAreas()
  async findSalesAreasForSelect(@Query() query: SalesAreaSelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log('GET /sales-organizations/internal/sales-areas/select');
    return this.salesOrganizationApiService.findSalesAreasForSelect(query);
  }

  // Lists a sales organization's sales areas
  @Get(':id/sales-areas')
  @ApiListSalesAreas()
  async listSalesAreas(@Param('id') id: string): Promise<SalesAreaDto[]> {
    this.logger.log(`GET /sales-organizations/internal/${id}/sales-areas`);
    return this.salesOrganizationApiService.listSalesAreas(id);
  }

  // Lists the channels a sales organization sells through
  @Get(':id/channels')
  @ApiListSalesOrganizationChannels()
  async listChannels(@Param('id') id: string): Promise<SalesOrganizationChannelDto[]> {
    this.logger.log(`GET /sales-organizations/internal/${id}/channels`);
    return this.salesOrganizationApiService.listChannels(id);
  }

  // Lists the divisions a sales organization sells
  @Get(':id/divisions')
  @ApiListSalesOrganizationDivisions()
  async listDivisions(@Param('id') id: string): Promise<SalesOrganizationDivisionDto[]> {
    this.logger.log(`GET /sales-organizations/internal/${id}/divisions`);
    return this.salesOrganizationApiService.listDivisions(id);
  }

  // Lists the sites allowed to ship for a sales organization's channels
  @Get(':id/delivering-sites')
  @ApiListDeliveringSites()
  async listDeliveringSites(@Param('id') id: string): Promise<DeliveringSiteDto[]> {
    this.logger.log(`GET /sales-organizations/internal/${id}/delivering-sites`);
    return this.salesOrganizationApiService.listDeliveringSites(id);
  }

  // Lists role assignments targeting a sales organization
  @Get(':id/role-assignments')
  @ApiListSalesOrganizationRoleAssignments()
  async listRoleAssignments(@Param('id') id: string): Promise<AssignmentWithNames[]> {
    this.logger.log(`GET /sales-organizations/internal/${id}/role-assignments`);
    return this.salesOrganizationApiService.findRoleAssignments(id);
  }

  // Returns the sales organization's feature lock deny-list
  @Get(':id/locks')
  @ApiGetSalesOrganizationLocks()
  async getLocks(@Param('id') id: string): Promise<FeatureLocksResponseDto> {
    this.logger.log(`GET /sales-organizations/internal/${id}/locks`);
    return this.salesOrganizationApiService.getFeatureLocks(id);
  }

  // Deletes a sales organization
  @Delete(':id')
  @ApiDeleteSalesOrganization()
  async remove(@Param('id') id: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /sales-organizations/internal/${id}`);
    return this.salesOrganizationApiService.remove(id);
  }

  // Deletes a sales area of a sales organization
  @Delete(':id/sales-areas/:areaId')
  @ApiDeleteSalesArea()
  async removeSalesArea(@Param('id') id: string, @Param('areaId') areaId: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /sales-organizations/internal/${id}/sales-areas/${areaId}`);
    return this.salesOrganizationApiService.removeSalesArea(id, areaId);
  }

  // Stops a site shipping for one of a sales organization's channels
  @Delete(':id/channels/:channelId/sites/:siteId')
  @ApiRemoveDeliveringSite()
  async removeDeliveringSite(
    @Param('id') id: string,
    @Param('channelId') channelId: string,
    @Param('siteId') siteId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /sales-organizations/internal/${id}/channels/${channelId}/sites/${siteId}`);
    return this.salesOrganizationApiService.removeDeliveringSite(id, channelId, siteId);
  }
}
