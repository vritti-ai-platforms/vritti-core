import type { CompanyDto } from '@domain/parties/dto/entity/company.dto';
import type { CompanyCountsDto } from '@domain/parties/dto/entity/company-counts.dto';
import type { UpdateCompanyFieldsDto } from '@domain/parties/dto/request/update-company-fields.dto';
import { PartiesDomainService } from '@domain/parties/services/parties.service';
import { PartyAddressesDomainService } from '@domain/party-addresses/services/party-addresses.service';
import { Injectable } from '@nestjs/common';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';

@Injectable()
export class LeProfileService {
  constructor(
    private readonly partiesService: PartiesDomainService,
    private readonly addressesService: PartyAddressesDomainService,
  ) {}

  // Updates the legal entity's party, upserting its primary address when address fields are supplied
  async update(legalEntityId: string, dto: UpdateCompanyFieldsDto): Promise<SuccessResponseDto> {
    const partyId = await this.partiesService.requireLegalEntityPartyId(legalEntityId);
    const { address, ...payload } = dto;
    const result = await this.partiesService.update(partyId, payload);
    if (address) {
      await this.addressesService.upsertPrimary(partyId, { ...address });
    }
    return result;
  }

  // Returns the legal entity's party with its primary address and main-line contact
  async find(legalEntityId: string): Promise<CompanyDto> {
    const partyId = await this.partiesService.requireLegalEntityPartyId(legalEntityId);
    return this.partiesService.findCompanyById(partyId);
  }

  // Counts the rows each tab of the legal entity's profile lists
  async findCounts(legalEntityId: string): Promise<CompanyCountsDto> {
    const partyId = await this.partiesService.requireLegalEntityPartyId(legalEntityId);
    return this.partiesService.findCompanyCounts(partyId);
  }
}
