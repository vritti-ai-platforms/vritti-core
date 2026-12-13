import { PartyDetailValues } from '@domain/parties/repositories/parties.repository';
import { PartiesDomainService } from '@domain/parties/services/parties.service';
import type { PartyAddressDto } from '@domain/party-addresses/dto/entity/party-address.dto';
import type { AddPartyAddressDto } from '@domain/party-addresses/dto/request/add-party-address.dto';
import type { UpdateAddressDto } from '@domain/party-addresses/dto/request/update-address.dto';
import { PartyAddressesDomainService } from '@domain/party-addresses/services/party-addresses.service';
import { Injectable } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

@Injectable()
export class LeEntityDetailsAddressesService {
  constructor(
    private readonly partiesService: PartiesDomainService,
    private readonly service: PartyAddressesDomainService,
  ) {}

  // Adds an address to the legal entity's party
  async add(legalEntityId: string, data: AddPartyAddressDto): Promise<CreateResponseDto<PartyAddressDto>> {
    const partyId = await this.partiesService.requireLegalEntityPartyId(legalEntityId);
    return this.service.add(partyId, data);
  }

  // Updates an address of the legal entity's party
  async update(legalEntityId: string, id: string, data: Omit<UpdateAddressDto, 'id'>): Promise<SuccessResponseDto> {
    await this.requireOwned(legalEntityId, id);
    return this.service.update(id, data);
  }

  // Returns the paginated addresss of the legal entity's party
  async findForTable(legalEntityId: string, state: TableState): Promise<{ result: PartyAddressDto[]; count: number }> {
    const partyId = await this.partiesService.requireLegalEntityPartyId(legalEntityId);
    return this.service.findForTable(partyId, state);
  }

  // Removes an address from the legal entity's party
  async remove(legalEntityId: string, id: string): Promise<SuccessResponseDto> {
    await this.requireOwned(legalEntityId, id);
    return this.service.remove(id);
  }

  // Refuses a address of any other party
  private async requireOwned(legalEntityId: string, id: string): Promise<void> {
    const partyId = await this.partiesService.requireLegalEntityPartyId(legalEntityId);
    await this.partiesService.assertOwnsDetail(partyId, PartyDetailValues.ADDRESS, id);
  }
}
