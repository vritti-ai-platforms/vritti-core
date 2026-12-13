import type {
  BankAccountHold,
  BankAccountHolderType,
} from '@commerce/legal-entity-parties/dto/request/bank-account-hold';
import type { EnsureLegalEntityParty } from '@commerce/legal-entity-parties/dto/request/ensure-legal-entity-party';
import type { EnsureLegalEntityPartyResponseDto } from '@commerce/legal-entity-parties/dto/response/ensure-legal-entity-party-response.dto';
import type { LegalEntityBankAccountResponseDto } from '@commerce/legal-entity-parties/dto/response/legal-entity-bank-account-response.dto';
import type { LegalEntityBankAccountsPageResponseDto } from '@commerce/legal-entity-parties/dto/response/legal-entity-bank-accounts-page-response.dto';
import type { LegalEntityTradeNameResponseDto } from '@commerce/legal-entity-parties/dto/response/legal-entity-trade-name-response.dto';
import type { CreatePartyBankAccountFieldsDto } from '@commerce/party-bank-accounts/dto/request/create-party-bank-account-fields.dto';
import type { PartyBankAccountFieldsDto } from '@commerce/party-bank-accounts/dto/request/party-bank-account-fields.dto';
import type { CreateTaxRegistrationDto } from '@commerce/tax-registrations/dto/request/create-tax-registration.dto';
import type { UpdateTaxRegistrationDto } from '@commerce/tax-registrations/dto/request/update-tax-registration.dto';
import type { TaxRegistrationResponseDto } from '@commerce/tax-registrations/dto/response/tax-registration-response.dto';
import type { TaxRegistrationsPageResponseDto } from '@commerce/tax-registrations/dto/response/tax-registrations-page-response.dto';
import { Injectable, Logger } from '@nestjs/common';
import type { TablePageRequest } from '@vritti/api-sdk/data-table';
import { NatsClientService } from '@vritti/api-sdk/nats';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

@Injectable()
export class LegalEntityPartiesGatewayService {
  private readonly logger = new Logger(LegalEntityPartiesGatewayService.name);

  constructor(private readonly nats: NatsClientService) {}

  // Adds a tax registration to a legal entity's party
  createRegistration(
    legalEntityId: string,
    dto: CreateTaxRegistrationDto,
  ): Promise<CreateResponseDto<TaxRegistrationResponseDto>> {
    this.logger.log(
      `org.legalEntityParties.registrations.create — legalEntityId: ${legalEntityId}, number: ${dto.registrationNumber}`,
    );
    return this.nats.send('commerce', 'org.legalEntityParties.registrations.create', { ...dto, legalEntityId });
  }

  // Adds a bank account to a legal entity's party
  createBankAccount(
    legalEntityId: string,
    dto: CreatePartyBankAccountFieldsDto,
  ): Promise<CreateResponseDto<LegalEntityBankAccountResponseDto>> {
    this.logger.log(`org.legalEntityParties.bankAccounts.create — legalEntityId: ${legalEntityId}`);
    return this.nats.send('commerce', 'org.legalEntityParties.bankAccounts.create', { legalEntityId, ...dto });
  }

  // Updates a legal entity's tax registration, limited to the named legal entity when one is given
  updateRegistration(legalEntityId: string, id: string, dto: UpdateTaxRegistrationDto): Promise<SuccessResponseDto> {
    this.logger.log(`org.legalEntityParties.registrations.update — id: ${id}`);
    return this.nats.send('commerce', 'org.legalEntityParties.registrations.update', { id, legalEntityId, ...dto });
  }

  // Replaces a legal entity's bank account details, limited to the named legal entity when one is given
  updateBankAccount(legalEntityId: string, id: string, dto: PartyBankAccountFieldsDto): Promise<SuccessResponseDto> {
    this.logger.log(`org.legalEntityParties.bankAccounts.update — id: ${id}`);
    return this.nats.send('commerce', 'org.legalEntityParties.bankAccounts.update', { ...dto, id, legalEntityId });
  }

  // Activates or retires a legal entity's bank account, limited to the named legal entity when one is given
  setBankAccountActive(legalEntityId: string, id: string, isActive: boolean): Promise<SuccessResponseDto> {
    this.logger.log(`org.legalEntityParties.bankAccounts.setActive — id: ${id}, isActive: ${isActive}`);
    return this.nats.send('commerce', 'org.legalEntityParties.bankAccounts.setActive', { id, isActive, legalEntityId });
  }

  // Creates the legal entity's party, or brings its legal name, country and given trade name in line with the entity
  ensure(party: EnsureLegalEntityParty): Promise<EnsureLegalEntityPartyResponseDto> {
    this.logger.log(`org.legalEntityParties.ensure — legalEntityId: ${party.legalEntityId}`);
    return this.nats.send('commerce', 'org.legalEntityParties.ensure', party);
  }

  // Marks a bank account as paying out for a payout account or channel, moving the holder's earlier hold
  placeHold(hold: BankAccountHold): Promise<SuccessResponseDto> {
    this.logger.log(
      `org.legalEntityParties.bankAccounts.placeHold — ${hold.holderType} ${hold.holderId} on ${hold.bankAccountId}`,
    );
    return this.nats.send('commerce', 'org.legalEntityParties.bankAccounts.placeHold', hold);
  }

  // Drops the hold a payout account or channel keeps on its bank account
  releaseHold(holderType: BankAccountHolderType, holderId: string): Promise<SuccessResponseDto> {
    this.logger.log(`org.legalEntityParties.bankAccounts.releaseHold — ${holderType} ${holderId}`);
    return this.nats.send('commerce', 'org.legalEntityParties.bankAccounts.releaseHold', { holderType, holderId });
  }

  // Returns a legal entity's bank account, limited to the named legal entity when one is given
  findBankAccountById(legalEntityId: string, id: string): Promise<LegalEntityBankAccountResponseDto> {
    this.logger.log(`org.legalEntityParties.bankAccounts.findById — id: ${id}`);
    return this.nats.send('commerce', 'org.legalEntityParties.bankAccounts.findById', { id, legalEntityId });
  }

  // Resolves one table page of a legal entity's tax registrations from a page request
  findRegistrationsForTable(legalEntityId: string, page: TablePageRequest): Promise<TaxRegistrationsPageResponseDto> {
    this.logger.log(`org.legalEntityParties.registrations.table — legalEntityId: ${legalEntityId}`);
    return this.nats.send('commerce', 'org.legalEntityParties.registrations.table', { legalEntityId, page });
  }

  // Resolves one table page of a legal entity's bank accounts from a page request
  findBankAccountsForTable(
    legalEntityId: string,
    page: TablePageRequest,
  ): Promise<LegalEntityBankAccountsPageResponseDto> {
    this.logger.log(`org.legalEntityParties.bankAccounts.table — legalEntityId: ${legalEntityId}`);
    return this.nats.send('commerce', 'org.legalEntityParties.bankAccounts.table', { legalEntityId, page });
  }

  // Lists every tax registration a legal entity holds
  listRegistrations(legalEntityId: string): Promise<TaxRegistrationResponseDto[]> {
    this.logger.log(`org.legalEntityParties.registrations.list — legalEntityId: ${legalEntityId}`);
    return this.nats.send('commerce', 'org.legalEntityParties.registrations.list', { legalEntityId });
  }

  // Lists every legal entity's tax registrations in the organization
  listAllRegistrations(): Promise<TaxRegistrationResponseDto[]> {
    this.logger.log('org.legalEntityParties.registrations.listAll');
    return this.nats.send('commerce', 'org.legalEntityParties.registrations.listAll', {});
  }

  // Lists every bank account a legal entity holds
  listBankAccounts(legalEntityId: string): Promise<LegalEntityBankAccountResponseDto[]> {
    this.logger.log(`org.legalEntityParties.bankAccounts.list — legalEntityId: ${legalEntityId}`);
    return this.nats.send('commerce', 'org.legalEntityParties.bankAccounts.list', { legalEntityId });
  }

  // Lists the trade name of every legal entity's party in the organization
  listTradeNames(): Promise<LegalEntityTradeNameResponseDto[]> {
    this.logger.log('org.legalEntityParties.listTradeNames');
    return this.nats.send('commerce', 'org.legalEntityParties.listTradeNames', {});
  }

  // Returns the legal entities' bank accounts among the given ids
  findBankAccountsByIds(ids: string[]): Promise<LegalEntityBankAccountResponseDto[]> {
    this.logger.log(`org.legalEntityParties.bankAccounts.findByIds — ${ids.length} ids`);
    return this.nats.send('commerce', 'org.legalEntityParties.bankAccounts.findByIds', { ids });
  }

  // Returns a bank account a payout can pay into: a legal entity's own and active, or a field error
  findBankAccountForPayout(bankAccountId: string): Promise<LegalEntityBankAccountResponseDto> {
    this.logger.log(`org.legalEntityParties.bankAccounts.findForPayout — bankAccountId: ${bankAccountId}`);
    return this.nats.send('commerce', 'org.legalEntityParties.bankAccounts.findForPayout', { bankAccountId });
  }

  // Removes a legal entity's party, refused while a supplier stands on it
  delete(legalEntityId: string): Promise<SuccessResponseDto> {
    this.logger.log(`org.legalEntityParties.delete — legalEntityId: ${legalEntityId}`);
    return this.nats.send('commerce', 'org.legalEntityParties.delete', { legalEntityId });
  }

  // Removes a tax registration of the named legal entity
  deleteRegistration(id: string, legalEntityId: string): Promise<SuccessResponseDto> {
    this.logger.log(`org.legalEntityParties.registrations.delete — id: ${id}, legalEntityId: ${legalEntityId}`);
    return this.nats.send('commerce', 'org.legalEntityParties.registrations.delete', { id, legalEntityId });
  }

  // Removes a legal entity's bank account, refused while a payout uses it
  deleteBankAccount(legalEntityId: string, id: string): Promise<SuccessResponseDto> {
    this.logger.log(`org.legalEntityParties.bankAccounts.delete — id: ${id}`);
    return this.nats.send('commerce', 'org.legalEntityParties.bankAccounts.delete', { id, legalEntityId });
  }
}
