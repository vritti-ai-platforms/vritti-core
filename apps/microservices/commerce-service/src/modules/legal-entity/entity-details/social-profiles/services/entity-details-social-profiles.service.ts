import { PartyDetailValues } from '@domain/parties/repositories/parties.repository';
import { PartiesDomainService } from '@domain/parties/services/parties.service';
import type { PartySocialProfileDto } from '@domain/party-social-profiles/dto/entity/party-social-profile.dto';
import type { SocialProfileInputDto } from '@domain/party-social-profiles/dto/request/social-profile-input.dto';
import type { UpdateSocialProfileDto } from '@domain/party-social-profiles/dto/request/update-social-profile.dto';
import { PartySocialProfilesDomainService } from '@domain/party-social-profiles/services/party-social-profiles.service';
import { Injectable } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

@Injectable()
export class LeEntityDetailsSocialProfilesService {
  constructor(
    private readonly partiesService: PartiesDomainService,
    private readonly service: PartySocialProfilesDomainService,
  ) {}

  // Creates a social profile for the legal entity's party
  async create(legalEntityId: string, data: SocialProfileInputDto): Promise<CreateResponseDto<PartySocialProfileDto>> {
    const partyId = await this.partiesService.requireLegalEntityPartyId(legalEntityId);
    return this.service.create(partyId, data);
  }

  // Updates a social profile of the legal entity's party
  async update(
    legalEntityId: string,
    id: string,
    data: Omit<UpdateSocialProfileDto, 'id'>,
  ): Promise<SuccessResponseDto> {
    await this.requireOwned(legalEntityId, id);
    return this.service.update(id, data);
  }

  // Returns the paginated social profiles of the legal entity's party
  async findForTable(
    legalEntityId: string,
    state: TableState,
  ): Promise<{ result: PartySocialProfileDto[]; count: number }> {
    const partyId = await this.partiesService.requireLegalEntityPartyId(legalEntityId);
    return this.service.findForTable(partyId, state);
  }

  // Deletes a social profile of the legal entity's party
  async delete(legalEntityId: string, id: string): Promise<SuccessResponseDto> {
    await this.requireOwned(legalEntityId, id);
    return this.service.delete(id);
  }

  // Refuses a social profile of any other party
  private async requireOwned(legalEntityId: string, id: string): Promise<void> {
    const partyId = await this.partiesService.requireLegalEntityPartyId(legalEntityId);
    await this.partiesService.assertOwnsDetail(partyId, PartyDetailValues.SOCIAL_PROFILE, id);
  }
}
