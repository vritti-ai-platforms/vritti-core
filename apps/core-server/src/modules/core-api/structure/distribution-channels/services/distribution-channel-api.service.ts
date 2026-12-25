import type { DistributionChannelDto } from '@domain/organization/dto/entity/distribution-channel.dto';
import type { CreateDistributionChannelInternalDto } from '@domain/organization/dto/request/create-distribution-channel-internal.dto';
import type { UpdateDistributionChannelInternalDto } from '@domain/organization/dto/request/update-distribution-channel-internal.dto';
import { DistributionChannelDomainService } from '@domain/organization/services/distribution-channel.service';
import { Injectable } from '@nestjs/common';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { SelectQueryResult } from '@vritti/api-sdk/select';
import type { DistributionChannelSelectQueryDto } from '../dto/request/distribution-channel-select-query.dto';

@Injectable()
export class DistributionChannelService {
  constructor(private readonly channelService: DistributionChannelDomainService) {}

  // Creates a channel of the organization
  async create(orgId: string, dto: CreateDistributionChannelInternalDto): Promise<DistributionChannelDto> {
    return this.channelService.create(orgId, dto);
  }

  // Updates a channel
  async update(id: string, dto: UpdateDistributionChannelInternalDto): Promise<SuccessResponseDto> {
    return this.channelService.update(id, dto);
  }

  // Marks a channel active or inactive
  async setActive(id: string, isActive: boolean): Promise<SuccessResponseDto> {
    return this.channelService.setActive(id, isActive);
  }

  // Reorders the organization's channels
  async reorder(orgId: string, ids: string[]): Promise<SuccessResponseDto> {
    return this.channelService.reorder(orgId, ids);
  }

  // Returns a single channel
  async findById(id: string): Promise<DistributionChannelDto> {
    return this.channelService.findById(id);
  }

  // Lists the organization's channels
  async findByOrg(orgId: string): Promise<DistributionChannelDto[]> {
    return this.channelService.findByOrg(orgId);
  }

  // Returns the organization's active channels as select options
  findForSelect(query: DistributionChannelSelectQueryDto): Promise<SelectQueryResult> {
    return this.channelService.findForSelect(query, query.salesOrganizationId);
  }

  // Deletes a channel
  async remove(id: string): Promise<SuccessResponseDto> {
    return this.channelService.remove(id);
  }
}
