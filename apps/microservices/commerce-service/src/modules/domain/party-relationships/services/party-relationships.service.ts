import { PartyFunctionsDomainService } from '@domain/party-functions/services/party-functions.service';
import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import { type TableState } from '@vritti/api-sdk/data-table';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, eq } from '@vritti/api-sdk/drizzle-orm';
import { NotFoundException } from '@vritti/api-sdk/exceptions';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type SelectOptionsQueryDto, type SelectQueryResult } from '@vritti/api-sdk/select';
import { type PartyFunctionType, parties, partyRelationships } from '@/db/schema';
import { PartyRelationshipDto } from '../dto/entity/party-relationship.dto';
import { PersonCompanyDto } from '../dto/entity/person-company.dto';
import type { AddCompanyContactDto } from '../dto/request/add-company-contact.dto';
import type { UpdateCompanyContactDto } from '../dto/request/update-company-contact.dto';
import { PartyRelationshipsDomainRepository } from '../repositories/party-relationships.repository';

@Injectable()
export class PartyRelationshipsDomainService {
  private readonly logger = new Logger(PartyRelationshipsDomainService.name);

  private static readonly RELATIONSHIP_FIELD_MAP: FieldMap = {
    childName: { column: parties.displayName, type: 'string' },
    jobTitle: { column: partyRelationships.jobTitle, type: 'string' },
  };

  private static readonly COMPANY_FIELD_MAP: FieldMap = {
    companyName: { column: parties.displayName, type: 'string' },
    jobTitle: { column: partyRelationships.jobTitle, type: 'string' },
  };

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly repository: PartyRelationshipsDomainRepository,
    private readonly functionsService: PartyFunctionsDomainService,
  ) {}

  // Links a person party to a company party, syncing the relationship's contact functions in one transaction
  async addRelationship(
    companyPartyId: string,
    data: Omit<AddCompanyContactDto, 'companyId'>,
  ): Promise<CreateResponseDto<PartyRelationshipDto>> {
    await this.requirePartyExists(companyPartyId);
    await this.requirePartyExists(data.childPartyId, 'Person not found.');

    const { functions, ...relationship } = data;
    const entity = await this.database.runInTransaction(async () => {
      const created = await this.repository.addRelationship({
        parentPartyId: companyPartyId,
        childPartyId: relationship.childPartyId,
        jobTitle: relationship.jobTitle ?? null,
        isActive: relationship.isActive ?? true,
      });
      if (functions?.length) {
        await this.functionsService.syncEntityFunctions({
          partyId: companyPartyId,
          target: { relationshipId: created.id },
          functions,
        });
      }
      return created;
    });

    this.logger.log(`Added relationship: company ${companyPartyId} -> person ${data.childPartyId}`);
    return { success: true, message: 'Contact added successfully.', data: PartyRelationshipDto.from(entity) };
  }

  // Gives one of a company party's active contacts a function, the primary holder when the company has none
  async addFunction(companyPartyId: string, relationshipId: string, functionCode: PartyFunctionType): Promise<void> {
    const relationship = await this.repository.findRelationshipById(relationshipId);
    if (!relationship || relationship.parentPartyId !== companyPartyId || !relationship.isActive) {
      throw new NotFoundException({
        label: 'Contact Not Found',
        detail: "That person is not an active contact of this company. Link them on the company's People tab first.",
      });
    }
    await this.functionsService.addRelationshipFunction(companyPartyId, relationshipId, functionCode);
  }

  // Updates a company-person relationship and re-syncs its contact functions in one transaction
  async updateRelationship(id: string, data: Omit<UpdateCompanyContactDto, 'id'>): Promise<SuccessResponseDto> {
    const existing = await this.repository.findRelationshipById(id);
    if (!existing) throw new NotFoundException('Relationship not found.');

    const { functions, ...relationship } = data;
    await this.database.runInTransaction(async () => {
      if (Object.keys(relationship).length > 0) await this.repository.updateRelationship(id, relationship);
      if (functions) {
        await this.functionsService.syncEntityFunctions({
          partyId: existing.parentPartyId,
          target: { relationshipId: id },
          functions,
        });
      }
    });

    this.logger.log(`Updated relationship: ${id}`);
    return { success: true, message: 'Contact updated successfully.' };
  }

  // Returns paginated people linked to a company party for the data table
  async findRelationshipsForTable(
    companyPartyId: string,
    state: TableState,
  ): Promise<{ result: PartyRelationshipDto[]; count: number }> {
    const fieldMap = PartyRelationshipsDomainService.RELATIONSHIP_FIELD_MAP;
    const { limit = 20, offset = 0 } = state.pagination;
    const orderBy = FilterProcessor.buildOrderBy(state.sort, fieldMap);
    const { result, count } = await this.repository.findRelationshipsForTable({
      where: and(
        eq(partyRelationships.parentPartyId, companyPartyId),
        FilterProcessor.buildWhere(state.filters, fieldMap),
        FilterProcessor.buildSearch(state.search, fieldMap),
      ),
      orderBy: orderBy.length > 0 ? orderBy : [asc(partyRelationships.createdAt)],
      limit,
      offset,
    });
    return { result: result.map((row) => PartyRelationshipDto.from(row)), count };
  }

  // Returns paginated companies a person party is linked to for the data table
  async findCompaniesForPerson(
    personId: string,
    state: TableState,
  ): Promise<{ result: PersonCompanyDto[]; count: number }> {
    const fieldMap = PartyRelationshipsDomainService.COMPANY_FIELD_MAP;
    const { limit = 20, offset = 0 } = state.pagination;
    const orderBy = FilterProcessor.buildOrderBy(state.sort, fieldMap);
    const { result, count } = await this.repository.findCompaniesForTable({
      where: and(
        eq(partyRelationships.childPartyId, personId),
        FilterProcessor.buildWhere(state.filters, fieldMap),
        FilterProcessor.buildSearch(state.search, fieldMap),
      ),
      orderBy: orderBy.length > 0 ? orderBy : [asc(partyRelationships.createdAt)],
      limit,
      offset,
    });
    return { result: result.map((row) => PersonCompanyDto.from(row, row.companyName)), count };
  }

  // Returns paginated relationship (person) options of a company party for select dropdowns, optionally holders of a function
  findForSelect(
    query: SelectOptionsQueryDto,
    partyId: string,
    functionCode?: PartyFunctionType,
  ): Promise<SelectQueryResult> {
    return this.repository.findOptionsForSelect(partyId, query, functionCode);
  }

  // Returns a company party's active contacts holding a function, the primary holder first
  async findHoldingFunction(companyPartyId: string, functionCode: PartyFunctionType): Promise<PartyRelationshipDto[]> {
    const rows = await this.repository.findHoldingFunction(companyPartyId, functionCode);
    return rows.map((row) => PartyRelationshipDto.from(row));
  }

  // Removes a company-person relationship
  async removeRelationship(id: string): Promise<SuccessResponseDto> {
    const existing = await this.repository.findRelationshipById(id);
    if (!existing) throw new NotFoundException('Relationship not found.');
    await this.repository.removeRelationship(id);
    this.logger.log(`Removed relationship: ${id}`);
    return { success: true, message: 'Contact removed successfully.' };
  }

  // Ensures a party exists, throwing if not found
  private async requirePartyExists(id: string, message = 'Party not found.'): Promise<void> {
    const exists = await this.repository.partyExists(id);
    if (!exists) throw new NotFoundException(message);
  }
}
