import type { CreateTaxRegistrationDto } from '@commerce/tax-registrations/dto/request/create-tax-registration.dto';
import type { UpdateTaxRegistrationDto } from '@commerce/tax-registrations/dto/request/update-tax-registration.dto';
import type { TaxRegistrationResponseDto } from '@commerce/tax-registrations/dto/response/tax-registration-response.dto';
import type { TaxRegistrationsPageResponseDto } from '@commerce/tax-registrations/dto/response/tax-registrations-page-response.dto';
import { SiteDomainService } from '@domain/site/services/site.service';
import { Injectable } from '@nestjs/common';
import type { TablePageRequest } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { LegalEntityPartiesGatewayService } from '@/modules/commerce-gateway/org-api/legal-entity-parties/services/legal-entity-parties-gateway.service';

@Injectable()
export class TaxRegistrationService {
  constructor(
    private readonly legalEntityPartiesService: LegalEntityPartiesGatewayService,
    private readonly siteService: SiteDomainService,
  ) {}

  // Adds a tax registration to a legal entity's party
  create(legalEntityId: string, dto: CreateTaxRegistrationDto): Promise<CreateResponseDto<TaxRegistrationResponseDto>> {
    return this.legalEntityPartiesService.createRegistration(legalEntityId, dto);
  }

  // Updates one of a legal entity's tax registrations; one a site trades under stays active and keeps what it is
  async update(legalEntityId: string, id: string, dto: UpdateTaxRegistrationDto): Promise<SuccessResponseDto> {
    if (dto.isActive === false) await this.siteService.assertRegistrationUnused(id);
    const usedBySites = await this.siteService.isRegistrationUsed(id);
    return this.legalEntityPartiesService.updateRegistration(legalEntityId, id, dto, usedBySites);
  }

  // Resolves one table page of a legal entity's tax registrations from the page request cloud sends
  findForTablePage(legalEntityId: string, page: TablePageRequest): Promise<TaxRegistrationsPageResponseDto> {
    return this.legalEntityPartiesService.findRegistrationsForTable(legalEntityId, page);
  }

  // Lists every tax registration a legal entity holds
  listByLegalEntity(legalEntityId: string): Promise<TaxRegistrationResponseDto[]> {
    return this.legalEntityPartiesService.listRegistrations(legalEntityId);
  }

  // Removes one of the legal entity's registrations no site trades under
  async deleteForLegalEntity(legalEntityId: string, id: string): Promise<SuccessResponseDto> {
    await this.siteService.assertRegistrationUnused(id);
    return this.legalEntityPartiesService.deleteRegistration(id, legalEntityId);
  }
}
