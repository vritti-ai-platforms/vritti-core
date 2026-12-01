import { PurchasingGroupsSelectQueryDto } from '@commerce/purchasing-groups/dto/request/purchasing-groups-select-query.dto';
import { PurchasingOrganizationDto } from '@domain/purchasing-organization/dto/entity/purchasing-organization.dto';
import { PurchasingOrganizationSiteDto } from '@domain/purchasing-organization/dto/entity/purchasing-organization-site.dto';
import { AddPurchasingOrganizationSiteInternalDto } from '@domain/purchasing-organization/dto/request/add-purchasing-organization-site-internal.dto';
import { CreatePurchasingOrganizationInternalDto } from '@domain/purchasing-organization/dto/request/create-purchasing-organization-internal.dto';
import { ReorderPurchasingOrganizationsInternalDto } from '@domain/purchasing-organization/dto/request/reorder-purchasing-organizations-internal.dto';
import { UpdatePurchasingOrganizationInternalDto } from '@domain/purchasing-organization/dto/request/update-purchasing-organization-internal.dto';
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
import { OrgStructureSelectQueryDto } from '../dto/request/org-structure-select-query.dto';
import { SetFeatureLocksInternalDto } from '../dto/request/set-feature-locks-internal.dto';
import type { FeatureLocksResponseDto } from '../dto/response/feature-locks-response.dto';
import {
  ApiAddPurchasingOrganizationSite,
  ApiCreatePurchasingOrganization,
  ApiDeletePurchasingOrganization,
  ApiGetPurchasingOrganization,
  ApiGetPurchasingOrganizationLocks,
  ApiListPurchasingOrganizationRoleAssignments,
  ApiListPurchasingOrganizationSites,
  ApiListPurchasingOrganizations,
  ApiRemovePurchasingOrganizationSite,
  ApiReorderPurchasingOrganizations,
  ApiSelectPurchasingOrganizationPurchasingGroups,
  ApiSelectPurchasingOrganizations,
  ApiSetPurchasingOrganizationLocks,
  ApiSetPurchasingOrganizationStandard,
  ApiUpdatePurchasingOrganization,
} from './docs/purchasing-organization.docs';
import { PurchasingOrganizationService } from './services/purchasing-organization-api.service';

@ApiTags('Purchasing Organizations')
@Controller('purchasing-organizations/internal')
@Require(AuthType.Cloud)
export class PurchasingOrganizationController {
  private readonly logger = new Logger(PurchasingOrganizationController.name);

  constructor(private readonly purchasingOrganizationApiService: PurchasingOrganizationService) {}

  // Creates a purchasing organization for an organization
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiCreatePurchasingOrganization()
  async create(
    @OrgId() orgId: string,
    @Body() dto: CreatePurchasingOrganizationInternalDto,
  ): Promise<PurchasingOrganizationDto> {
    this.logger.log(`POST /purchasing-organizations/internal — "${dto.name}" for org ${orgId}`);
    return this.purchasingOrganizationApiService.create(orgId, dto);
  }

  // Adds a site to a purchasing organization
  @Post(':id/sites')
  @HttpCode(HttpStatus.CREATED)
  @ApiAddPurchasingOrganizationSite()
  async addSite(
    @Param('id') id: string,
    @Body() dto: AddPurchasingOrganizationSiteInternalDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`POST /purchasing-organizations/internal/${id}/sites — site ${dto.siteId}`);
    return this.purchasingOrganizationApiService.addSite(id, dto);
  }

  // Updates a purchasing organization
  @Patch(':id')
  @ApiUpdatePurchasingOrganization()
  async update(
    @Param('id') id: string,
    @Body() dto: UpdatePurchasingOrganizationInternalDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /purchasing-organizations/internal/${id}`);
    return this.purchasingOrganizationApiService.update(id, dto);
  }

  // Makes the purchasing organization the site's standard one
  @Patch(':id/sites/:siteId/standard')
  @ApiSetPurchasingOrganizationStandard()
  async setStandard(@Param('id') id: string, @Param('siteId') siteId: string): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /purchasing-organizations/internal/${id}/sites/${siteId}/standard`);
    return this.purchasingOrganizationApiService.setStandard(id, siteId);
  }

  // Replaces the purchasing organization's feature lock deny-list
  @Put(':id/locks')
  @ApiSetPurchasingOrganizationLocks()
  async setLocks(@Param('id') id: string, @Body() dto: SetFeatureLocksInternalDto): Promise<SuccessResponseDto> {
    this.logger.log(`PUT /purchasing-organizations/internal/${id}/locks`);
    return this.purchasingOrganizationApiService.setFeatureLocks(id, dto);
  }

  // Reorders the organization's purchasing organizations
  @Patch('reorder')
  @ApiReorderPurchasingOrganizations()
  async reorder(
    @OrgId() orgId: string,
    @Body() dto: ReorderPurchasingOrganizationsInternalDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(
      `PATCH /purchasing-organizations/internal/reorder — ${pluralize('purchasing organization', dto.ids.length, true)} for org ${orgId}`,
    );
    return this.purchasingOrganizationApiService.reorder(orgId, dto.ids);
  }

  // Returns a single purchasing organization
  @Get(':id')
  @ApiGetPurchasingOrganization()
  async findById(@Param('id') id: string): Promise<PurchasingOrganizationDto> {
    this.logger.log(`GET /purchasing-organizations/internal/${id}`);
    return this.purchasingOrganizationApiService.findById(id);
  }

  // Lists the organization's purchasing organizations
  @Get()
  @ApiListPurchasingOrganizations()
  async list(@OrgId() orgId: string): Promise<PurchasingOrganizationDto[]> {
    this.logger.log(`GET /purchasing-organizations/internal — org ${orgId}`);
    return this.purchasingOrganizationApiService.findByOrg(orgId);
  }

  // Returns purchasing organizations as select options
  @Get('select')
  @ApiSelectPurchasingOrganizations()
  async findForSelect(@Query() query: OrgStructureSelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log('GET /purchasing-organizations/internal/select');
    return this.purchasingOrganizationApiService.findForSelect(query);
  }

  // Lists a purchasing organization's sites
  @Get(':id/sites')
  @ApiListPurchasingOrganizationSites()
  async listSites(@Param('id') id: string): Promise<PurchasingOrganizationSiteDto[]> {
    this.logger.log(`GET /purchasing-organizations/internal/${id}/sites`);
    return this.purchasingOrganizationApiService.listSites(id);
  }

  // Lists role assignments targeting a purchasing organization
  @Get(':id/role-assignments')
  @ApiListPurchasingOrganizationRoleAssignments()
  async listRoleAssignments(@Param('id') id: string): Promise<AssignmentWithNames[]> {
    this.logger.log(`GET /purchasing-organizations/internal/${id}/role-assignments`);
    return this.purchasingOrganizationApiService.findRoleAssignments(id);
  }

  // Returns the organization's purchasing groups a role assignment in the purchasing organization may be limited to
  @Get(':id/purchasing-groups/select')
  @ApiSelectPurchasingOrganizationPurchasingGroups()
  async findPurchasingGroupsForSelect(
    @Param('id') id: string,
    @Query() query: PurchasingGroupsSelectQueryDto,
  ): Promise<SelectQueryResult> {
    this.logger.log(`GET /purchasing-organizations/internal/${id}/purchasing-groups/select`);
    return this.purchasingOrganizationApiService.findPurchasingGroupsForSelect(id, query);
  }

  // Returns the purchasing organization's feature lock deny-list
  @Get(':id/locks')
  @ApiGetPurchasingOrganizationLocks()
  async getLocks(@Param('id') id: string): Promise<FeatureLocksResponseDto> {
    this.logger.log(`GET /purchasing-organizations/internal/${id}/locks`);
    return this.purchasingOrganizationApiService.getFeatureLocks(id);
  }

  // Deletes a purchasing organization
  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiDeletePurchasingOrganization()
  async remove(@Param('id') id: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /purchasing-organizations/internal/${id}`);
    return this.purchasingOrganizationApiService.remove(id);
  }

  // Removes a site from a purchasing organization
  @Delete(':id/sites/:siteId')
  @HttpCode(HttpStatus.OK)
  @ApiRemovePurchasingOrganizationSite()
  async removeSite(@Param('id') id: string, @Param('siteId') siteId: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /purchasing-organizations/internal/${id}/sites/${siteId}`);
    return this.purchasingOrganizationApiService.removeSite(id, siteId);
  }
}
