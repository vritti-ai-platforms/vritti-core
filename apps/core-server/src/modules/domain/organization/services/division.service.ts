import { Injectable, Logger } from '@nestjs/common';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { SelectOptionsQueryDto, SelectQueryResult } from '@vritti/api-sdk/select';
import type { Division } from '@/db/schema';
import { sequentialSortOrders } from '@/utils/sort-order';
import { DivisionDto } from '../dto/entity/division.dto';
import type { CreateDivisionInternalDto } from '../dto/request/create-division-internal.dto';
import type { UpdateDivisionInternalDto } from '../dto/request/update-division-internal.dto';
import { DivisionDomainRepository } from '../repositories/division.repository';

@Injectable()
export class DivisionDomainService {
  private readonly logger = new Logger(DivisionDomainService.name);

  constructor(private readonly divisionRepository: DivisionDomainRepository) {}

  // Creates a division of an organization
  async create(orgId: string, dto: CreateDivisionInternalDto): Promise<DivisionDto> {
    await this.assertCodeFree(orgId, dto.code);
    const created = await this.divisionRepository.create({
      organizationId: orgId,
      name: dto.name,
      code: dto.code,
      sortOrder: await this.divisionRepository.nextSortOrder(orgId),
    });
    this.logger.log(`Created division "${dto.name}" (${created.id}) for org ${orgId}`);
    return DivisionDto.from({ ...created, salesOrganizationCount: 0 });
  }

  // Updates a division's name or code
  async update(id: string, dto: UpdateDivisionInternalDto): Promise<SuccessResponseDto> {
    const division = await this.requireExisting(id);
    if (dto.code && dto.code !== division.code) await this.assertCodeFree(division.organizationId, dto.code);
    await this.divisionRepository.update(id, {
      ...(dto.name && { name: dto.name }),
      ...(dto.code && { code: dto.code }),
      updatedAt: new Date(),
    });
    this.logger.log(`Updated division ${id}`);
    return { success: true, message: `Division "${dto.name ?? division.name}" updated.` };
  }

  // Marks a division active or inactive
  async setActive(id: string, isActive: boolean): Promise<SuccessResponseDto> {
    const division = await this.requireExisting(id);
    await this.divisionRepository.update(id, { isActive, updatedAt: new Date() });
    this.logger.log(`Set division ${id} ${isActive ? 'active' : 'inactive'}`);
    return { success: true, message: `Division "${division.name}" ${isActive ? 'activated' : 'deactivated'}.` };
  }

  // Reorders the organization's divisions
  async reorder(orgId: string, ids: string[]): Promise<SuccessResponseDto> {
    const found = await this.divisionRepository.findByIds(orgId, ids);
    if (found.length !== ids.length) {
      throw new BadRequestException({
        label: 'Invalid Divisions',
        detail: 'One or more divisions do not exist or belong to a different organization.',
      });
    }
    await this.divisionRepository.setSortOrders(orgId, sequentialSortOrders(ids));
    this.logger.log(`Reordered ${pluralize('division', ids.length, true)} for org ${orgId}`);
    return { success: true, message: 'Divisions reordered successfully.' };
  }

  // Returns a single division
  async findById(id: string): Promise<DivisionDto> {
    const division = await this.divisionRepository.findDetailById(id);
    if (!division) throw new NotFoundException('Division not found.');
    return DivisionDto.from(division);
  }

  // Lists the organization's divisions in display order
  async findByOrg(orgId: string): Promise<DivisionDto[]> {
    const rows = await this.divisionRepository.findByOrg(orgId);
    return rows.map(DivisionDto.from);
  }

  // Returns the organization's active divisions as select options, optionally only those a sales org has switched on
  findForSelect(query: SelectOptionsQueryDto, salesOrganizationId?: string): Promise<SelectQueryResult> {
    return this.divisionRepository.findForSelectOptions(query, salesOrganizationId);
  }

  // Deletes a division no sales org sells
  async remove(id: string): Promise<SuccessResponseDto> {
    const division = await this.divisionRepository.findDetailById(id);
    if (!division) throw new NotFoundException('Division not found.');
    if (division.salesOrganizationCount > 0) {
      throw new ConflictException({
        label: 'Division In Use',
        detail: `"${division.name}" is sold by ${pluralize('sales organization', division.salesOrganizationCount, true)}. Remove it from them first.`,
      });
    }
    await this.divisionRepository.delete(id);
    this.logger.log(`Deleted division "${division.name}" (${id})`);
    return { success: true, message: `Division "${division.name}" deleted.` };
  }

  // Loads a division or fails with a 404
  private async requireExisting(id: string): Promise<Division> {
    const division = await this.divisionRepository.findById(id);
    if (!division) throw new NotFoundException('Division not found.');
    return division;
  }

  // Rejects a code another division of the organization already uses
  private async assertCodeFree(orgId: string, code: string): Promise<void> {
    const existing = await this.divisionRepository.findByOrgAndCode(orgId, code);
    if (existing) {
      throw new ConflictException({
        label: 'Duplicate Code',
        detail: `A division with code "${code}" already exists in this organization.`,
        errors: [{ field: 'code', message: 'Code already in use' }],
      });
    }
  }
}
