import { PartyDetailValues } from '@domain/parties/repositories/parties.repository';
import { PartiesDomainService } from '@domain/parties/services/parties.service';
import type { PartyIdentifierDto } from '@domain/party-identifiers/dto/entity/party-identifier.dto';
import type { AddPartyIdentifierDto } from '@domain/party-identifiers/dto/request/add-party-identifier.dto';
import { PartyIdentifiersDomainService } from '@domain/party-identifiers/services/party-identifiers.service';
import { Injectable } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

@Injectable()
export class LeEntityDetailsIdentifiersService {
  constructor(
    private readonly partiesService: PartiesDomainService,
    private readonly service: PartyIdentifiersDomainService,
  ) {}

  // Adds an identifier to the legal entity's party
  async add(legalEntityId: string, data: AddPartyIdentifierDto): Promise<CreateResponseDto<PartyIdentifierDto>> {
    const partyId = await this.partiesService.requireLegalEntityPartyId(legalEntityId);
    return this.service.add(partyId, data);
  }

  // Returns the paginated identifiers of the legal entity's party
  async findForTable(
    legalEntityId: string,
    state: TableState,
  ): Promise<{ result: PartyIdentifierDto[]; count: number }> {
    const partyId = await this.partiesService.requireLegalEntityPartyId(legalEntityId);
    return this.service.findForTable(partyId, state);
  }

  // Removes an identifier from the legal entity's party
  async remove(legalEntityId: string, id: string): Promise<SuccessResponseDto> {
    await this.requireOwned(legalEntityId, id);
    return this.service.remove(id);
  }

  // Refuses a identifier of any other party
  private async requireOwned(legalEntityId: string, id: string): Promise<void> {
    const partyId = await this.partiesService.requireLegalEntityPartyId(legalEntityId);
    await this.partiesService.assertOwnsDetail(partyId, PartyDetailValues.IDENTIFIER, id);
  }
}
