import { PartyDetailValues } from '@domain/parties/repositories/parties.repository';
import { PartiesDomainService } from '@domain/parties/services/parties.service';
import type { PartyRelationshipDto } from '@domain/party-relationships/dto/entity/party-relationship.dto';
import type { AddPartyContactDto } from '@domain/party-relationships/dto/request/add-party-contact.dto';
import type { UpdateCompanyContactDto } from '@domain/party-relationships/dto/request/update-company-contact.dto';
import { PartyRelationshipsDomainService } from '@domain/party-relationships/services/party-relationships.service';
import { Injectable } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

@Injectable()
export class LeEntityDetailsContactsService {
  constructor(
    private readonly partiesService: PartiesDomainService,
    private readonly service: PartyRelationshipsDomainService,
  ) {}

  // Links a person as a contact of the legal entity's party
  async add(legalEntityId: string, data: AddPartyContactDto): Promise<CreateResponseDto<PartyRelationshipDto>> {
    const partyId = await this.partiesService.requireLegalEntityPartyId(legalEntityId);
    return this.service.addRelationship(partyId, data);
  }

  // Updates a contact of the legal entity's party
  async update(
    legalEntityId: string,
    id: string,
    data: Omit<UpdateCompanyContactDto, 'id'>,
  ): Promise<SuccessResponseDto> {
    await this.requireOwned(legalEntityId, id);
    return this.service.updateRelationship(id, data);
  }

  // Returns the paginated contacts of the legal entity's party
  async findForTable(
    legalEntityId: string,
    state: TableState,
  ): Promise<{ result: PartyRelationshipDto[]; count: number }> {
    const partyId = await this.partiesService.requireLegalEntityPartyId(legalEntityId);
    return this.service.findRelationshipsForTable(partyId, state);
  }

  // Removes a contact from the legal entity's party
  async remove(legalEntityId: string, id: string): Promise<SuccessResponseDto> {
    await this.requireOwned(legalEntityId, id);
    return this.service.removeRelationship(id);
  }

  // Refuses a contact of any other party
  private async requireOwned(legalEntityId: string, id: string): Promise<void> {
    const partyId = await this.partiesService.requireLegalEntityPartyId(legalEntityId);
    await this.partiesService.assertOwnsDetail(partyId, PartyDetailValues.CONTACT, id);
  }
}
