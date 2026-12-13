import { PartyDetailValues } from '@domain/parties/repositories/parties.repository';
import { PartiesDomainService } from '@domain/parties/services/parties.service';
import type { PartyCommunicationDto } from '@domain/party-communications/dto/entity/party-communication.dto';
import type { PartyCommunicationInputDto } from '@domain/party-communications/dto/request/party-communication-input.dto';
import type { UpdateCommunicationDto } from '@domain/party-communications/dto/request/update-communication.dto';
import { PartyCommunicationsDomainService } from '@domain/party-communications/services/party-communications.service';
import { Injectable } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

@Injectable()
export class LeEntityDetailsCommunicationsService {
  constructor(
    private readonly partiesService: PartiesDomainService,
    private readonly service: PartyCommunicationsDomainService,
  ) {}

  // Creates a communication for the legal entity's party
  async create(
    legalEntityId: string,
    data: PartyCommunicationInputDto,
  ): Promise<CreateResponseDto<PartyCommunicationDto>> {
    const partyId = await this.partiesService.requireLegalEntityPartyId(legalEntityId);
    return this.service.create(partyId, data);
  }

  // Updates a communication of the legal entity's party
  async update(
    legalEntityId: string,
    id: string,
    data: Omit<UpdateCommunicationDto, 'id'>,
  ): Promise<SuccessResponseDto> {
    await this.requireOwned(legalEntityId, id);
    return this.service.update(id, data);
  }

  // Returns the paginated communications of the legal entity's party
  async findForTable(
    legalEntityId: string,
    state: TableState,
  ): Promise<{ result: PartyCommunicationDto[]; count: number }> {
    const partyId = await this.partiesService.requireLegalEntityPartyId(legalEntityId);
    return this.service.findForTable(partyId, state);
  }

  // Deletes a communication of the legal entity's party
  async delete(legalEntityId: string, id: string): Promise<SuccessResponseDto> {
    await this.requireOwned(legalEntityId, id);
    return this.service.delete(id);
  }

  // Refuses a communication of any other party
  private async requireOwned(legalEntityId: string, id: string): Promise<void> {
    const partyId = await this.partiesService.requireLegalEntityPartyId(legalEntityId);
    await this.partiesService.assertOwnsDetail(partyId, PartyDetailValues.COMMUNICATION, id);
  }
}
