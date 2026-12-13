import type { LegalEntityBankAccountResponseDto } from '@commerce/legal-entity-parties/dto/response/legal-entity-bank-account-response.dto';
import type { LegalEntityBankAccountsPageResponseDto } from '@commerce/legal-entity-parties/dto/response/legal-entity-bank-accounts-page-response.dto';
import type { CreatePartyBankAccountFieldsDto } from '@commerce/party-bank-accounts/dto/request/create-party-bank-account-fields.dto';
import type { PartyBankAccountFieldsDto } from '@commerce/party-bank-accounts/dto/request/party-bank-account-fields.dto';
import { LegalEntityDomainRepository } from '@domain/legal-entity/repositories/legal-entity.repository';
import { Injectable } from '@nestjs/common';
import type { TablePageRequest } from '@vritti/api-sdk/data-table';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { LegalEntityPartiesGatewayService } from '@/modules/commerce-gateway/org-api/legal-entity-parties/services/legal-entity-parties-gateway.service';

// The cloud's legal entity bank accounts: the accounts of each legal entity's party in commerce, in the same shape
// Entity Details reads and writes
@Injectable()
export class BankAccountService {
  constructor(
    private readonly legalEntityPartiesService: LegalEntityPartiesGatewayService,
    private readonly legalEntityRepository: LegalEntityDomainRepository,
  ) {}

  // Adds a bank account to a legal entity of the organization
  async create(
    orgId: string,
    legalEntityId: string,
    dto: CreatePartyBankAccountFieldsDto,
  ): Promise<CreateResponseDto<LegalEntityBankAccountResponseDto>> {
    await this.assertLegalEntityInOrg(orgId, legalEntityId);
    return this.legalEntityPartiesService.createBankAccount(legalEntityId, dto);
  }

  // Replaces the details of one of a legal entity's bank accounts
  update(legalEntityId: string, id: string, dto: PartyBankAccountFieldsDto): Promise<SuccessResponseDto> {
    return this.legalEntityPartiesService.updateBankAccount(legalEntityId, id, dto);
  }

  // Activates or retires one of a legal entity's bank accounts
  setActive(legalEntityId: string, id: string, isActive: boolean): Promise<SuccessResponseDto> {
    return this.legalEntityPartiesService.setBankAccountActive(legalEntityId, id, isActive);
  }

  // Returns one of a legal entity's bank accounts
  findById(legalEntityId: string, id: string): Promise<LegalEntityBankAccountResponseDto> {
    return this.legalEntityPartiesService.findBankAccountById(legalEntityId, id);
  }

  // Cloud's data table: it holds the view state and sends the page request; core resolves one legal entity's page
  findForTablePage(legalEntityId: string, page: TablePageRequest): Promise<LegalEntityBankAccountsPageResponseDto> {
    return this.legalEntityPartiesService.findBankAccountsForTable(legalEntityId, page);
  }

  // Lists the bank accounts of one legal entity
  listByLegalEntity(legalEntityId: string): Promise<LegalEntityBankAccountResponseDto[]> {
    return this.legalEntityPartiesService.listBankAccounts(legalEntityId);
  }

  // Deletes one of a legal entity's bank accounts; commerce refuses one a payout pays into
  delete(legalEntityId: string, id: string): Promise<SuccessResponseDto> {
    return this.legalEntityPartiesService.deleteBankAccount(legalEntityId, id);
  }

  // Refuses a legal entity that is missing or belongs to another organization
  private async assertLegalEntityInOrg(orgId: string, legalEntityId: string): Promise<void> {
    const legalEntity = await this.legalEntityRepository.findById(legalEntityId);
    if (!legalEntity || legalEntity.organizationId !== orgId) {
      throw new BadRequestException({
        label: 'Invalid Legal Entity',
        detail: 'The legal entity does not exist or belongs to a different organization.',
      });
    }
  }
}
