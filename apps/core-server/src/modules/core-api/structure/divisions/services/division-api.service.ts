import type { DivisionDto } from '@domain/organization/dto/entity/division.dto';
import type { CreateDivisionInternalDto } from '@domain/organization/dto/request/create-division-internal.dto';
import type { UpdateDivisionInternalDto } from '@domain/organization/dto/request/update-division-internal.dto';
import { DivisionDomainService } from '@domain/organization/services/division.service';
import { Injectable } from '@nestjs/common';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { SelectQueryResult } from '@vritti/api-sdk/select';
import type { DivisionSelectQueryDto } from '../dto/request/division-select-query.dto';

@Injectable()
export class DivisionService {
  constructor(private readonly divisionService: DivisionDomainService) {}

  // Creates a division of the organization
  async create(orgId: string, dto: CreateDivisionInternalDto): Promise<DivisionDto> {
    return this.divisionService.create(orgId, dto);
  }

  // Updates a division
  async update(id: string, dto: UpdateDivisionInternalDto): Promise<SuccessResponseDto> {
    return this.divisionService.update(id, dto);
  }

  // Marks a division active or inactive
  async setActive(id: string, isActive: boolean): Promise<SuccessResponseDto> {
    return this.divisionService.setActive(id, isActive);
  }

  // Reorders the organization's divisions
  async reorder(orgId: string, ids: string[]): Promise<SuccessResponseDto> {
    return this.divisionService.reorder(orgId, ids);
  }

  // Returns a single division
  async findById(id: string): Promise<DivisionDto> {
    return this.divisionService.findById(id);
  }

  // Lists the organization's divisions
  async findByOrg(orgId: string): Promise<DivisionDto[]> {
    return this.divisionService.findByOrg(orgId);
  }

  // Returns the organization's active divisions as select options
  findForSelect(query: DivisionSelectQueryDto): Promise<SelectQueryResult> {
    return this.divisionService.findForSelect(query, query.salesOrganizationId);
  }

  // Deletes a division
  async remove(id: string): Promise<SuccessResponseDto> {
    return this.divisionService.remove(id);
  }
}
