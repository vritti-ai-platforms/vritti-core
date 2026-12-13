import type { LegalEntityTaxRegistrationDto } from '@domain/parties/dto/entity/legal-entity-tax-registration.dto';
import type { CreateLegalEntityRegistrationDto } from '@domain/parties/dto/request/create-legal-entity-registration.dto';
import type { UpdateLegalEntityRegistrationDto } from '@domain/parties/dto/request/update-legal-entity-registration.dto';
import { PartiesDomainService } from '@domain/parties/services/parties.service';
import { Injectable } from '@nestjs/common';
import type { TablePageRequest } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

@Injectable()
export class LegalEntityRegistrationsService {
  constructor(private readonly partiesService: PartiesDomainService) {}

  // Adds a registration to a legal entity's party; a primary one leaves it the legal entity's only primary
  async create(dto: CreateLegalEntityRegistrationDto): Promise<CreateResponseDto<LegalEntityTaxRegistrationDto>> {
    const { legalEntityId, ...data } = dto;
    const partyId = await this.partiesService.requireLegalEntityPartyId(legalEntityId);
    return this.partiesService.createLegalEntityRegistration(partyId, legalEntityId, data);
  }

  // Updates a legal entity's registration, activating it before and retiring it after the other changes so the primary
  // stays active throughout
  async update(dto: UpdateLegalEntityRegistrationDto): Promise<SuccessResponseDto> {
    const { id, legalEntityId, isActive, ...data } = dto;
    const registration = await this.partiesService.findLegalEntityRegistrationById(id, legalEntityId);
    if (isActive === true) await this.partiesService.setRegistrationActive(id, true);
    await this.partiesService.updateRegistration(id, data);
    if (isActive === false) await this.partiesService.setRegistrationActive(id, false);
    if (data.isPrimary) {
      const partyId = await this.partiesService.requireLegalEntityPartyId(registration.legalEntityId);
      await this.partiesService.clearOtherPrimaryRegistrations(partyId, id);
    }
    return { success: true, message: `"${data.registrationNumber ?? registration.registrationNumber}" updated.` };
  }

  // Returns one legal entity party's registration
  findById(id: string): Promise<LegalEntityTaxRegistrationDto> {
    return this.partiesService.findLegalEntityRegistrationById(id);
  }

  // Returns a page of a legal entity's registrations
  findForTable(
    legalEntityId: string,
    page: TablePageRequest,
  ): Promise<{ result: LegalEntityTaxRegistrationDto[]; count: number }> {
    return this.partiesService.findLegalEntityRegistrationsForTable(legalEntityId, page);
  }

  // Lists a legal entity's registrations — the origin GSTIN/VAT set tax resolution reads from
  list(legalEntityId: string): Promise<LegalEntityTaxRegistrationDto[]> {
    return this.partiesService.listLegalEntityRegistrations(legalEntityId);
  }

  // Lists the registrations of every legal entity of the organization, for the structure aggregate
  listAll(): Promise<LegalEntityTaxRegistrationDto[]> {
    return this.partiesService.listLegalEntityRegistrations();
  }

  // Removes a registration of the named legal entity; another legal entity's reads as missing
  async delete(id: string, legalEntityId: string): Promise<SuccessResponseDto> {
    const registration = await this.partiesService.findLegalEntityRegistrationById(id, legalEntityId);
    await this.partiesService.deleteRegistration(id);
    return { success: true, message: `"${registration.registrationNumber}" removed.` };
  }
}
