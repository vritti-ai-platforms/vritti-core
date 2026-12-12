import { StructureOwnerValues } from '@commerce/structure-references/dto/request/find-structure-references.dto';
import type { LegalEntityDto } from '@domain/legal-entity/dto/entity/legal-entity.dto';
import type { CreateLegalEntityInternalDto } from '@domain/legal-entity/dto/request/create-legal-entity-internal.dto';
import type { UpdateLegalEntityInternalDto } from '@domain/legal-entity/dto/request/update-legal-entity-internal.dto';
import { LegalEntityDomainService } from '@domain/legal-entity/services/legal-entity.service';
import type { AssignmentWithNames } from '@domain/user-role/repositories/user-role-assignment.repository';
import { UserRoleDomainService } from '@domain/user-role/services/user-role.service';
import { Injectable } from '@nestjs/common';
import { ConflictException } from '@vritti/api-sdk/exceptions';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { SelectQueryResult } from '@vritti/api-sdk/select';
import { TaxRegistrationsGatewayService } from '@/modules/commerce-gateway/le-api/tax-registrations/services/tax-registrations-gateway.service';
import { StructureReferencesGatewayService } from '@/modules/commerce-gateway/org-api/structure-references/services/structure-references-gateway.service';
import type { OrgStructureSelectQueryDto } from '../../dto/request/org-structure-select-query.dto';
import type { SetFeatureLocksInternalDto } from '../../dto/request/set-feature-locks-internal.dto';
import type { FeatureLocksResponseDto } from '../../dto/response/feature-locks-response.dto';

@Injectable()
export class LegalEntityService {
  constructor(
    private readonly legalEntityService: LegalEntityDomainService,
    private readonly userRoleService: UserRoleDomainService,
    private readonly taxRegistrationsService: TaxRegistrationsGatewayService,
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

  // Creates a legal entity
  async create(orgId: string, dto: CreateLegalEntityInternalDto): Promise<LegalEntityDto> {
    return this.legalEntityService.create(orgId, dto);
  }

  // Updates a legal entity Registrations live in commerce, so the half of the currency lock that counts them sits here
  async update(id: string, dto: UpdateLegalEntityInternalDto): Promise<SuccessResponseDto> {
    if (dto.currencyCode) {
      const registrations = await this.taxRegistrationsService.listByLegalEntity(id);
      if (registrations.length > 0) {
        throw new ConflictException({
          label: 'Currency Locked',
          detail: 'The base currency cannot change once the legal entity holds tax registrations.',
        });
      }
    }
    return this.legalEntityService.update(id, dto);
  }

  // Reorders a batch of sibling legal entities
  async reorder(orgId: string, ids: string[]): Promise<SuccessResponseDto> {
    return this.legalEntityService.reorder(orgId, ids);
  }

  // Deletes a legal entity commerce holds nothing of
  async remove(id: string): Promise<SuccessResponseDto> {
    const legalEntity = await this.legalEntityService.findById(id);
    await this.structureReferencesService.assertNoRecords(
      legalEntity.organizationId,
      StructureOwnerValues.LEGAL_ENTITY,
      id,
      legalEntity.name,
    );
    return this.legalEntityService.remove(id);
  }
}
