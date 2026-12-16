import type { PartyTaxRegistrationDto } from '@domain/parties/dto/entity/party-tax-registration.dto';
import type { CreatePartyRegistrationDto } from '@domain/parties/dto/request/create-party-registration.dto';
import type { UpdateEntityDetailsRegistrationDto } from '@domain/parties/dto/request/update-entity-details-registration.dto';
import { PartyDetailValues } from '@domain/parties/repositories/parties.repository';
import { PartiesDomainService } from '@domain/parties/services/parties.service';
import { Injectable } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

@Injectable()
export class LeEntityDetailsRegistrationsService {
  constructor(private readonly partiesService: PartiesDomainService) {}

  // Creates a tax registration for the legal entity's party
  async create(
    legalEntityId: string,
    data: CreatePartyRegistrationDto,
  ): Promise<CreateResponseDto<PartyTaxRegistrationDto>> {
    const partyId = await this.partiesService.requireLegalEntityPartyId(legalEntityId);
    return this.partiesService.createRegistration(partyId, data);
  }

  // Updates a tax registration of the legal entity's party
  async update(
    legalEntityId: string,
    id: string,
    data: Omit<UpdateEntityDetailsRegistrationDto, 'id'>,
  ): Promise<SuccessResponseDto> {
    await this.requireOwned(legalEntityId, id);
    const { usedBySites, ...changes } = data;
    return this.partiesService.updateRegistration(id, changes, usedBySites);
  }

  // Activates or retires a tax registration of the legal entity's party
  async setActive(legalEntityId: string, id: string, isActive: boolean): Promise<SuccessResponseDto> {
    await this.requireOwned(legalEntityId, id);
    return this.partiesService.setRegistrationActive(id, isActive);
  }

  // Returns the paginated tax registrations of the legal entity's party
  async findForTable(
    legalEntityId: string,
    state: TableState,
  ): Promise<{ result: PartyTaxRegistrationDto[]; count: number }> {
    const partyId = await this.partiesService.requireLegalEntityPartyId(legalEntityId);
    return this.partiesService.findRegistrationsForTable(partyId, state);
  }

  // Deletes a tax registration of the legal entity's party
  async delete(legalEntityId: string, id: string): Promise<SuccessResponseDto> {
    await this.requireOwned(legalEntityId, id);
    return this.partiesService.deleteRegistration(id);
  }

  // Refuses a registration of any other party
  private async requireOwned(legalEntityId: string, id: string): Promise<void> {
    const partyId = await this.partiesService.requireLegalEntityPartyId(legalEntityId);
    await this.partiesService.assertOwnsDetail(partyId, PartyDetailValues.REGISTRATION, id);
  }
}
