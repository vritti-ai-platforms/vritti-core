import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { SelectOptionsQueryDto, SelectQueryResult } from '@vritti/api-sdk/select';
import { AUTH_STATUS_EVENTS, SalesOrgUpdatedEvent } from '@/common/events/auth-status.events';
import type { SalesArea, SalesOrganization } from '@/db/schema';
import { SalesAreaDto } from '../dto/entity/sales-area.dto';
import type { CreateSalesAreaInternalDto } from '../dto/request/create-sales-area-internal.dto';
import { SalesAreaDomainRepository } from '../repositories/sales-area.repository';
import { SalesOrganizationChannelDomainRepository } from '../repositories/sales-organization-channel.repository';
import { SalesOrganizationDivisionDomainRepository } from '../repositories/sales-organization-division.repository';

@Injectable()
export class SalesAreaDomainService {
  private readonly logger = new Logger(SalesAreaDomainService.name);

  constructor(
    private readonly salesAreaRepository: SalesAreaDomainRepository,
    private readonly channelRepository: SalesOrganizationChannelDomainRepository,
    private readonly divisionRepository: SalesOrganizationDivisionDomainRepository,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  // Creates a sales area of a sales organization: one of its channels with one of its divisions, once only
  async create(salesOrganization: SalesOrganization, dto: CreateSalesAreaInternalDto): Promise<SalesAreaDto> {
    if (!(await this.channelRepository.sellsThrough(salesOrganization.id, dto.distributionChannelId))) {
      throw new BadRequestException({
        label: 'Channel Not Switched On',
        detail: `"${salesOrganization.name}" doesn't sell through this channel. Switch it on first.`,
        errors: [{ field: 'distributionChannelId', message: 'Not a channel of the sales organization' }],
      });
    }
    if (!(await this.divisionRepository.sells(salesOrganization.id, dto.divisionId))) {
      throw new BadRequestException({
        label: 'Division Not Switched On',
        detail: `"${salesOrganization.name}" doesn't sell this division. Switch it on first.`,
        errors: [{ field: 'divisionId', message: 'Not a division of the sales organization' }],
      });
    }
    const existing = await this.salesAreaRepository.findByCombination(
      salesOrganization.id,
      dto.distributionChannelId,
      dto.divisionId,
    );
    if (existing) {
      throw new ConflictException({
        label: 'Sales Area Exists',
        detail: `"${salesOrganization.name}" already has this channel and division as a sales area.`,
      });
    }
    const created = await this.salesAreaRepository.create({
      organizationId: salesOrganization.organizationId,
      salesOrganizationId: salesOrganization.id,
      legalEntityId: salesOrganization.legalEntityId,
      distributionChannelId: dto.distributionChannelId,
      divisionId: dto.divisionId,
    });
    this.logger.log(`Created sales area ${created.id} of sales organization ${salesOrganization.id}`);
    this.announceChange(salesOrganization);
    return this.findById(salesOrganization.id, created.id);
  }

  // Marks a sales area active or inactive
  async setActive(
    salesOrganization: SalesOrganization,
    areaId: string,
    isActive: boolean,
  ): Promise<SuccessResponseDto> {
    await this.requireArea(salesOrganization.id, areaId);
    await this.salesAreaRepository.update(areaId, { isActive, updatedAt: new Date() });
    this.logger.log(`Set sales area ${areaId} ${isActive ? 'active' : 'inactive'}`);
    this.announceChange(salesOrganization);
    return { success: true, message: `Sales area ${isActive ? 'activated' : 'deactivated'}.` };
  }

  // Returns one of a sales organization's sales areas
  async findById(salesOrganizationId: string, areaId: string): Promise<SalesAreaDto> {
    const area = await this.salesAreaRepository.findDetailById(areaId);
    if (!area || area.salesOrganizationId !== salesOrganizationId) throw new NotFoundException('Sales area not found.');
    return SalesAreaDto.from(area);
  }

  // Lists a sales organization's sales areas in display order
  async findBySalesOrg(salesOrganizationId: string): Promise<SalesAreaDto[]> {
    const rows = await this.salesAreaRepository.findBySalesOrg(salesOrganizationId);
    return rows.map(SalesAreaDto.from);
  }

  // Lists every sales area of the organization's sales organizations in display order
  async findByOrg(orgId: string): Promise<SalesAreaDto[]> {
    const rows = await this.salesAreaRepository.findByOrg(orgId);
    return rows.map(SalesAreaDto.from);
  }

  // Returns active sales areas as select options, optionally of one legal entity
  findForSelect(query: SelectOptionsQueryDto, legalEntityId?: string): Promise<SelectQueryResult> {
    return this.salesAreaRepository.findForSelectOptions(query, legalEntityId);
  }

  // Returns any sales area of the organization with its names, or fails with a 404
  async findByIdInOrg(areaId: string): Promise<SalesAreaDto> {
    const area = await this.salesAreaRepository.findDetailById(areaId);
    if (!area) throw new NotFoundException('Sales area not found.');
    return SalesAreaDto.from(area);
  }

  // Loads one of a sales organization's sales areas or fails with a 404
  async requireArea(salesOrganizationId: string, areaId: string): Promise<SalesArea> {
    const area = await this.salesAreaRepository.findById(areaId);
    if (!area || area.salesOrganizationId !== salesOrganizationId) throw new NotFoundException('Sales area not found.');
    return area;
  }

  // Deletes a sales area no site supplies other sites through
  async remove(salesOrganization: SalesOrganization, areaId: string): Promise<SuccessResponseDto> {
    const area = await this.findById(salesOrganization.id, areaId);
    if (area.internalSupplySiteCount > 0) {
      throw new ConflictException({
        label: 'Sales Area In Use',
        detail: `${pluralize('site', area.internalSupplySiteCount, true)} supply other sites through "${area.channelName} · ${area.divisionName}". Give them another internal supply sales area first.`,
      });
    }
    await this.salesAreaRepository.delete(areaId);
    this.logger.log(`Deleted sales area ${areaId} of sales organization ${salesOrganization.id}`);
    this.announceChange(salesOrganization);
    return { success: true, message: `Sales area "${area.channelName} · ${area.divisionName}" deleted.` };
  }

  // Re-pushes auth state after the sales areas change
  private announceChange(salesOrganization: SalesOrganization): void {
    this.eventEmitter.emit(
      AUTH_STATUS_EVENTS.SALES_ORG_UPDATED,
      new SalesOrgUpdatedEvent(salesOrganization.id, salesOrganization.organizationId),
    );
  }
}
