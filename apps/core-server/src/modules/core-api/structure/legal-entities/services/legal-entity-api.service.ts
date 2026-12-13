import { LegalEntityPartyOutcomeValues } from '@commerce/legal-entity-parties/dto/response/ensure-legal-entity-party-response.dto';
import { StructureOwnerValues } from '@commerce/structure-references/dto/request/find-structure-references.dto';
import type { CreateLegalEntityInternalDto } from '@domain/legal-entity/dto/request/create-legal-entity-internal.dto';
import type { UpdateLegalEntityInternalDto } from '@domain/legal-entity/dto/request/update-legal-entity-internal.dto';
import { LegalEntityDomainService } from '@domain/legal-entity/services/legal-entity.service';
import type { AssignmentWithNames } from '@domain/user-role/repositories/user-role-assignment.repository';
import { UserRoleDomainService } from '@domain/user-role/services/user-role.service';
import { Injectable } from '@nestjs/common';
import { ConflictException } from '@vritti/api-sdk/exceptions';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { SelectQueryResult } from '@vritti/api-sdk/select';
import { LegalEntityPartiesGatewayService } from '@/modules/commerce-gateway/org-api/legal-entity-parties/services/legal-entity-parties-gateway.service';
import { StructureReferencesGatewayService } from '@/modules/commerce-gateway/org-api/structure-references/services/structure-references-gateway.service';
import type { OrgStructureSelectQueryDto } from '../../dto/request/org-structure-select-query.dto';
import type { SetFeatureLocksInternalDto } from '../../dto/request/set-feature-locks-internal.dto';
import type { FeatureLocksResponseDto } from '../../dto/response/feature-locks-response.dto';
import type { EnsureLegalEntityPartiesResponseDto } from '../dto/response/ensure-legal-entity-parties-response.dto';
import type { LegalEntityResponseDto } from '../dto/response/legal-entity-response.dto';

@Injectable()
export class LegalEntityService {
  constructor(
    private readonly legalEntityService: LegalEntityDomainService,
    private readonly userRoleService: UserRoleDomainService,
    private readonly legalEntityPartiesService: LegalEntityPartiesGatewayService,
    private readonly structureReferencesService: StructureReferencesGatewayService,
  ) {}

  // Returns legal entities as select options with subtree exclusion
  findForSelect(query: OrgStructureSelectQueryDto): Promise<SelectQueryResult> {
    return this.legalEntityService.findForSelect(query, query.excludeId);
  }

  // Lists role assignments targeting a legal entity
  async findRoleAssignments(legalEntityId: string): Promise<AssignmentWithNames[]> {
    return this.userRoleService.findByLegalEntity(legalEntityId);
  }

  // Returns the legal entity's stored feature lock deny-list
  async getFeatureLocks(id: string): Promise<FeatureLocksResponseDto> {
    return { featureLocks: await this.legalEntityService.getFeatureLocks(id) };
  }

  // Replaces the legal entity's feature lock deny-list
  async setFeatureLocks(id: string, dto: SetFeatureLocksInternalDto): Promise<SuccessResponseDto> {
    return this.legalEntityService.setFeatureLocks(id, dto.featureLocks ?? null);
  }

  // Creates a legal entity and its party in commerce, which holds the legal name
  async create(orgId: string, dto: CreateLegalEntityInternalDto): Promise<LegalEntityResponseDto> {
    const legalEntity = await this.legalEntityService.create(orgId, dto);
    await this.legalEntityPartiesService.ensure({
      legalEntityId: legalEntity.id,
      name: legalEntity.name,
      countryCode: legalEntity.country,
      legalName: dto.legalName,
    });
    return { ...legalEntity, legalName: dto.legalName };
  }

  // Updates a legal entity and keeps its party's name, country and legal name in line; registrations live in commerce,
  // so the half of the currency lock that counts them sits here
  async update(id: string, dto: UpdateLegalEntityInternalDto): Promise<SuccessResponseDto> {
    if (dto.currencyCode) {
      const registrations = await this.legalEntityPartiesService.listRegistrations(id);
      if (registrations.length > 0) {
        throw new ConflictException({
          label: 'Currency Locked',
          detail: 'The base currency cannot change once the legal entity holds tax registrations.',
        });
      }
    }
    const result = await this.legalEntityService.update(id, dto);
    if (dto.name || dto.country || dto.legalName) {
      const legalEntity = await this.legalEntityService.findById(id);
      await this.legalEntityPartiesService.ensure({
        legalEntityId: legalEntity.id,
        name: legalEntity.name,
        countryCode: legalEntity.country,
        legalName: dto.legalName,
      });
    }
    return result;
  }

  // Ensures every legal entity of the organization has its party, reporting what each needed
  async ensureParties(orgId: string): Promise<EnsureLegalEntityPartiesResponseDto> {
    const legalEntities = await this.legalEntityService.listByOrg(orgId);
    const ensured: EnsureLegalEntityPartiesResponseDto['legalEntities'] = [];
    for (const legalEntity of legalEntities) {
      const { partyId, outcome } = await this.legalEntityPartiesService.ensure({
        legalEntityId: legalEntity.id,
        name: legalEntity.name,
        countryCode: legalEntity.country,
      });
      ensured.push({ legalEntityId: legalEntity.id, name: legalEntity.name, partyId, outcome });
    }
    return {
      legalEntities: ensured,
      created: ensured.filter((entry) => entry.outcome === LegalEntityPartyOutcomeValues.CREATED).length,
      updated: ensured.filter((entry) => entry.outcome === LegalEntityPartyOutcomeValues.UPDATED).length,
      unchanged: ensured.filter((entry) => entry.outcome === LegalEntityPartyOutcomeValues.UNCHANGED).length,
    };
  }

  // Reorders a batch of sibling legal entities
  async reorder(orgId: string, ids: string[]): Promise<SuccessResponseDto> {
    return this.legalEntityService.reorder(orgId, ids);
  }

  // Deletes a legal entity commerce holds nothing of but its own party, which goes with it
  async remove(id: string): Promise<SuccessResponseDto> {
    const legalEntity = await this.legalEntityService.findById(id);
    await this.structureReferencesService.assertNoRecords(
      legalEntity.organizationId,
      StructureOwnerValues.LEGAL_ENTITY,
      id,
      legalEntity.name,
    );
    return this.legalEntityService.remove(id, () => this.legalEntityPartiesService.delete(id));
  }
}
