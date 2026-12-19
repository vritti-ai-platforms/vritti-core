import { StructureOwnerValues } from '@commerce/structure-references/dto/request/find-structure-references.dto';
import type { CreateLegalEntityInternalDto } from '@domain/legal-entity/dto/request/create-legal-entity-internal.dto';
import type { UpdateLegalEntityInternalDto } from '@domain/legal-entity/dto/request/update-legal-entity-internal.dto';
import {
  fixedFieldChanges,
  LegalEntityDomainService,
  legalEntityInUse,
} from '@domain/legal-entity/services/legal-entity.service';
import type { AssignmentWithNames } from '@domain/user-role/repositories/user-role-assignment.repository';
import { UserRoleDomainService } from '@domain/user-role/services/user-role.service';
import { Injectable, Logger } from '@nestjs/common';
import { InternalServerErrorException } from '@vritti/api-sdk/exceptions';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { SelectQueryResult } from '@vritti/api-sdk/select';
import { LegalEntityPartiesGatewayService } from '@/modules/commerce-gateway/org-api/legal-entity-parties/services/legal-entity-parties-gateway.service';
import { StructureReferencesGatewayService } from '@/modules/commerce-gateway/org-api/structure-references/services/structure-references-gateway.service';
import type { OrgStructureSelectQueryDto } from '../../dto/request/org-structure-select-query.dto';
import type { SetFeatureLocksInternalDto } from '../../dto/request/set-feature-locks-internal.dto';
import type { FeatureLocksResponseDto } from '../../dto/response/feature-locks-response.dto';
import type { LegalEntityResponseDto } from '../dto/response/legal-entity-response.dto';

@Injectable()
export class LegalEntityService {
  private readonly logger = new Logger(LegalEntityService.name);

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

  // Creates a legal entity with its trade-name-holding party in one transaction, deleting the party if the commit fails
  async create(orgId: string, dto: CreateLegalEntityInternalDto): Promise<LegalEntityResponseDto> {
    let partyCreatedFor: string | undefined;
    try {
      const legalEntity = await this.legalEntityService.create(orgId, dto, async (inserted) => {
        await this.legalEntityPartiesService.ensure({
          legalEntityId: inserted.id,
          name: inserted.name,
          countryCode: inserted.country,
          fiscalYearStartMonth: inserted.fiscalYearStart,
          tradeName: dto.tradeName,
        });
        partyCreatedFor = inserted.id;
      });
      return { ...legalEntity, tradeName: dto.tradeName };
    } catch (error) {
      if (partyCreatedFor) {
        await this.undoAfterFailedCommit(partyCreatedFor, (id) => this.legalEntityPartiesService.delete(id));
      }
      throw error;
    }
  }

  // Updates a legal entity and its party in one transaction, restoring the party if the commit fails
  async update(id: string, dto: UpdateLegalEntityInternalDto): Promise<SuccessResponseDto> {
    // Registrations live in commerce, so the half of the lock that counts them sits here
    const previous = await this.legalEntityService.findById(id);
    const fixed = fixedFieldChanges(previous, dto);
    if (fixed.length > 0 && (await this.legalEntityPartiesService.listRegistrations(id)).length > 0) {
      throw legalEntityInUse(fixed);
    }
    if (!dto.name && !dto.country && !dto.tradeName && dto.fiscalYearStart === undefined)
      return this.legalEntityService.update(id, dto);

    const previousTradeName = dto.tradeName ? await this.findTradeName(previous) : undefined;
    let partyEnsured = false;
    try {
      return await this.legalEntityService.update(id, dto, async (legalEntity) => {
        await this.legalEntityPartiesService.ensure({
          legalEntityId: legalEntity.id,
          name: legalEntity.name,
          countryCode: legalEntity.country,
          fiscalYearStartMonth: legalEntity.fiscalYearStart,
          tradeName: dto.tradeName,
        });
        partyEnsured = true;
      });
    } catch (error) {
      if (partyEnsured) {
        await this.undoAfterFailedCommit(id, (legalEntityId) =>
          this.legalEntityPartiesService.ensure({
            legalEntityId,
            name: previous.name,
            countryCode: previous.country,
            fiscalYearStartMonth: previous.fiscalYearStart,
            tradeName: previousTradeName,
          }),
        );
      }
      throw error;
    }
  }

  // Reorders a batch of sibling legal entities
  async reorder(orgId: string, ids: string[]): Promise<SuccessResponseDto> {
    return this.legalEntityService.reorder(orgId, ids);
  }

  // Deletes a legal entity commerce holds nothing of but its own party, which goes with it in the same transaction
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

  // Returns the trade name the legal entity's party holds; a legal entity is never without its party
  private async findTradeName(legalEntity: { id: string; name: string }): Promise<string> {
    const tradeNames = await this.legalEntityPartiesService.listTradeNames();
    const entry = tradeNames.find((tradeName) => tradeName.legalEntityId === legalEntity.id);
    if (!entry) {
      throw new InternalServerErrorException(`Legal entity "${legalEntity.name}" (${legalEntity.id}) has no party.`);
    }
    return entry.tradeName;
  }

  // Undoes a party change after a failed commit, logging a failed undo so the commit's own error reaches the caller
  private async undoAfterFailedCommit(
    legalEntityId: string,
    undo: (legalEntityId: string) => Promise<unknown>,
  ): Promise<void> {
    try {
      await undo(legalEntityId);
    } catch (error) {
      this.logger.error(
        `Could not undo the party change of legal entity ${legalEntityId} after its transaction failed to commit`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }
}
