import { DistributionChannelDto } from '@domain/organization/dto/entity/distribution-channel.dto';
import { CreateDistributionChannelInternalDto } from '@domain/organization/dto/request/create-distribution-channel-internal.dto';
import { SetActiveInternalDto } from '@domain/organization/dto/request/set-active-internal.dto';
import { UpdateDistributionChannelInternalDto } from '@domain/organization/dto/request/update-distribution-channel-internal.dto';
import { ReorderInternalDto } from '@domain/sales-organization/dto/request/reorder-internal.dto';
import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Logger, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthType, Require } from '@vritti/api-sdk/auth';
import { pluralize } from '@vritti/api-sdk/pluralize';
import { SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { SelectQueryResult } from '@vritti/api-sdk/select';
import { OrgId } from '@/security/decorators/org-id.decorator';
import {
  ApiCreateDistributionChannel,
  ApiDeleteDistributionChannel,
  ApiGetDistributionChannel,
  ApiListDistributionChannels,
  ApiReorderDistributionChannels,
  ApiSelectDistributionChannels,
  ApiSetDistributionChannelActive,
  ApiUpdateDistributionChannel,
} from './docs/distribution-channel.docs';
import { DistributionChannelSelectQueryDto } from './dto/request/distribution-channel-select-query.dto';
import { DistributionChannelService } from './services/distribution-channel-api.service';

@ApiTags('Distribution Channels')
@Controller('distribution-channels/internal')
@Require(AuthType.Cloud)
export class DistributionChannelController {
  private readonly logger = new Logger(DistributionChannelController.name);

  constructor(private readonly channelApiService: DistributionChannelService) {}

  // Creates a channel of the organization
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiCreateDistributionChannel()
  async create(
    @OrgId() orgId: string,
    @Body() dto: CreateDistributionChannelInternalDto,
  ): Promise<DistributionChannelDto> {
    this.logger.log(`POST /distribution-channels/internal — "${dto.name}" for org ${orgId}`);
    return this.channelApiService.create(orgId, dto);
  }

  // Updates a channel
  @Patch(':id')
  @ApiUpdateDistributionChannel()
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateDistributionChannelInternalDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /distribution-channels/internal/${id}`);
    return this.channelApiService.update(id, dto);
  }

  // Marks a channel active or inactive
  @Patch(':id/active')
  @ApiSetDistributionChannelActive()
  async setActive(@Param('id') id: string, @Body() dto: SetActiveInternalDto): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /distribution-channels/internal/${id}/active`);
    return this.channelApiService.setActive(id, dto.isActive);
  }

  // Reorders the organization's channels
  @Patch('reorder')
  @ApiReorderDistributionChannels()
  async reorder(@OrgId() orgId: string, @Body() dto: ReorderInternalDto): Promise<SuccessResponseDto> {
    this.logger.log(
      `PATCH /distribution-channels/internal/reorder — ${pluralize('channel', dto.ids.length, true)} for org ${orgId}`,
    );
    return this.channelApiService.reorder(orgId, dto.ids);
  }

  // Returns a single channel
  @Get(':id')
  @ApiGetDistributionChannel()
  async findById(@Param('id') id: string): Promise<DistributionChannelDto> {
    this.logger.log(`GET /distribution-channels/internal/${id}`);
    return this.channelApiService.findById(id);
  }

  // Lists the organization's channels
  @Get()
  @ApiListDistributionChannels()
  async list(@OrgId() orgId: string): Promise<DistributionChannelDto[]> {
    this.logger.log(`GET /distribution-channels/internal — org ${orgId}`);
    return this.channelApiService.findByOrg(orgId);
  }

  // Returns the organization's active channels as select options
  @Get('select')
  @ApiSelectDistributionChannels()
  async findForSelect(@Query() query: DistributionChannelSelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log('GET /distribution-channels/internal/select');
    return this.channelApiService.findForSelect(query);
  }

  // Deletes a channel
  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiDeleteDistributionChannel()
  async remove(@Param('id') id: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /distribution-channels/internal/${id}`);
    return this.channelApiService.remove(id);
  }
}
