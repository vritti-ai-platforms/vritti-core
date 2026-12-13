import { PartyDetailValues } from '@domain/parties/repositories/parties.repository';
import { PartiesDomainService } from '@domain/parties/services/parties.service';
import type { PartyLicenseDto } from '@domain/party-licenses/dto/entity/party-license.dto';
import type { CreatePartyLicenseDto } from '@domain/party-licenses/dto/request/create-party-license.dto';
import type { UpdateCompanyLicenseDto } from '@domain/party-licenses/dto/request/update-company-license.dto';
import { PartyLicensesDomainService } from '@domain/party-licenses/services/party-licenses.service';
import { Injectable } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

@Injectable()
export class LeEntityDetailsLicensesService {
  constructor(
    private readonly partiesService: PartiesDomainService,
    private readonly service: PartyLicensesDomainService,
  ) {}

  // Creates a license for the legal entity's party
  async create(legalEntityId: string, data: CreatePartyLicenseDto): Promise<CreateResponseDto<PartyLicenseDto>> {
    const partyId = await this.partiesService.requireLegalEntityPartyId(legalEntityId);
    return this.service.create(partyId, data);
  }

  // Updates a license of the legal entity's party
  async update(
    legalEntityId: string,
    id: string,
    data: Omit<UpdateCompanyLicenseDto, 'id'>,
  ): Promise<SuccessResponseDto> {
    await this.requireOwned(legalEntityId, id);
    return this.service.update(id, data);
  }

  // Returns the paginated licenses of the legal entity's party
  async findForTable(legalEntityId: string, state: TableState): Promise<{ result: PartyLicenseDto[]; count: number }> {
    const partyId = await this.partiesService.requireLegalEntityPartyId(legalEntityId);
    return this.service.findForTable(partyId, state);
  }

  // Deletes a license of the legal entity's party
  async delete(legalEntityId: string, id: string): Promise<SuccessResponseDto> {
    await this.requireOwned(legalEntityId, id);
    return this.service.delete(id);
  }

  // Refuses a license of any other party
  private async requireOwned(legalEntityId: string, id: string): Promise<void> {
    const partyId = await this.partiesService.requireLegalEntityPartyId(legalEntityId);
    await this.partiesService.assertOwnsDetail(partyId, PartyDetailValues.LICENSE, id);
  }
}
