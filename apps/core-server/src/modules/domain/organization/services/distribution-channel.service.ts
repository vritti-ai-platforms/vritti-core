import { Injectable, Logger } from '@nestjs/common';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { SelectOptionsQueryDto, SelectQueryResult } from '@vritti/api-sdk/select';
import type { DistributionChannel } from '@/db/schema';
import { sequentialSortOrders } from '@/utils/sort-order';
import { DistributionChannelDto } from '../dto/entity/distribution-channel.dto';
import type { CreateDistributionChannelInternalDto } from '../dto/request/create-distribution-channel-internal.dto';
import type { UpdateDistributionChannelInternalDto } from '../dto/request/update-distribution-channel-internal.dto';
import { DistributionChannelDomainRepository } from '../repositories/distribution-channel.repository';

@Injectable()
export class DistributionChannelDomainService {
  private readonly logger = new Logger(DistributionChannelDomainService.name);

  constructor(private readonly channelRepository: DistributionChannelDomainRepository) {}

  // Creates a channel of an organization
  async create(orgId: string, dto: CreateDistributionChannelInternalDto): Promise<DistributionChannelDto> {
    await this.assertCodeFree(orgId, dto.code);
    const created = await this.channelRepository.create({
      organizationId: orgId,
      name: dto.name,
      code: dto.code,
      sortOrder: await this.channelRepository.nextSortOrder(orgId),
    });
    this.logger.log(`Created channel "${dto.name}" (${created.id}) for org ${orgId}`);
    return DistributionChannelDto.from({ ...created, salesOrganizationCount: 0 });
  }

  // Updates a channel's name or code
  async update(id: string, dto: UpdateDistributionChannelInternalDto): Promise<SuccessResponseDto> {
    const channel = await this.requireExisting(id);
    if (dto.code && dto.code !== channel.code) await this.assertCodeFree(channel.organizationId, dto.code);
    await this.channelRepository.update(id, {
      ...(dto.name && { name: dto.name }),
      ...(dto.code && { code: dto.code }),
      updatedAt: new Date(),
    });
    this.logger.log(`Updated channel ${id}`);
    return { success: true, message: `Channel "${dto.name ?? channel.name}" updated.` };
  }

  // Marks a channel active or inactive
  async setActive(id: string, isActive: boolean): Promise<SuccessResponseDto> {
    const channel = await this.requireExisting(id);
    await this.channelRepository.update(id, { isActive, updatedAt: new Date() });
    this.logger.log(`Set channel ${id} ${isActive ? 'active' : 'inactive'}`);
    return { success: true, message: `Channel "${channel.name}" ${isActive ? 'activated' : 'deactivated'}.` };
  }

  // Reorders the organization's channels
  async reorder(orgId: string, ids: string[]): Promise<SuccessResponseDto> {
    const found = await this.channelRepository.findByIds(orgId, ids);
    if (found.length !== ids.length) {
      throw new BadRequestException({
        label: 'Invalid Channels',
        detail: 'One or more channels do not exist or belong to a different organization.',
      });
    }
    await this.channelRepository.setSortOrders(orgId, sequentialSortOrders(ids));
    this.logger.log(`Reordered ${pluralize('channel', ids.length, true)} for org ${orgId}`);
    return { success: true, message: 'Channels reordered successfully.' };
  }

  // Returns a single channel
  async findById(id: string): Promise<DistributionChannelDto> {
    const channel = await this.channelRepository.findDetailById(id);
    if (!channel) throw new NotFoundException('Channel not found.');
    return DistributionChannelDto.from(channel);
  }

  // Lists the organization's channels in display order
  async findByOrg(orgId: string): Promise<DistributionChannelDto[]> {
    const rows = await this.channelRepository.findByOrg(orgId);
    return rows.map(DistributionChannelDto.from);
  }

  // Returns the organization's active channels as select options, optionally only those a sales org has switched on
  findForSelect(query: SelectOptionsQueryDto, salesOrganizationId?: string): Promise<SelectQueryResult> {
    return this.channelRepository.findForSelectOptions(query, salesOrganizationId);
  }

  // Deletes a channel no sales org sells through
  async remove(id: string): Promise<SuccessResponseDto> {
    const channel = await this.channelRepository.findDetailById(id);
    if (!channel) throw new NotFoundException('Channel not found.');
    if (channel.salesOrganizationCount > 0) {
      throw new ConflictException({
        label: 'Channel In Use',
        detail: `"${channel.name}" is used by ${pluralize('sales organization', channel.salesOrganizationCount, true)}. Switch it off for them first.`,
      });
    }
    await this.channelRepository.delete(id);
    this.logger.log(`Deleted channel "${channel.name}" (${id})`);
    return { success: true, message: `Channel "${channel.name}" deleted.` };
  }

  // Loads a channel or fails with a 404
  private async requireExisting(id: string): Promise<DistributionChannel> {
    const channel = await this.channelRepository.findById(id);
    if (!channel) throw new NotFoundException('Channel not found.');
    return channel;
  }

  // Rejects a code another channel of the organization already uses
  private async assertCodeFree(orgId: string, code: string): Promise<void> {
    const existing = await this.channelRepository.findByOrgAndCode(orgId, code);
    if (existing) {
      throw new ConflictException({
        label: 'Duplicate Code',
        detail: `A channel with code "${code}" already exists in this organization.`,
        errors: [{ field: 'code', message: 'Code already in use' }],
      });
    }
  }
}
