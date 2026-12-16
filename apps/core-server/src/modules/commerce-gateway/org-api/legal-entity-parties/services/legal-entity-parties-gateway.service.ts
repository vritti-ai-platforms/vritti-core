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
import type { CreatePayoutAccountDto } from '@/modules/core-api/structure/payout-accounts/dto/request/create-payout-account.dto';
import type { UpdatePayoutAccountDto } from '@/modules/core-api/structure/payout-accounts/dto/request/update-payout-account.dto';
import type { PayoutAccountDto } from '@/modules/core-api/structure/payout-accounts/dto/response/payout-account.dto';
import type { PayoutAccountsPageResponseDto } from '@/modules/core-api/structure/payout-accounts/dto/response/payout-accounts-page-response.dto';
import type { CreatePayoutChannelDto } from '@/modules/core-api/structure/payout-channels/dto/request/create-payout-channel.dto';
import type { PayoutChannelDto } from '@/modules/core-api/structure/payout-channels/dto/response/payout-channel.dto';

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

  // Adds a payout account to a bank account; commerce has payments-service check it and holds the bank account
  payoutAccountsCreate(dto: CreatePayoutAccountDto): Promise<CreateResponseDto<PayoutAccountDto>> {
    this.logger.log(`org.legalEntityParties.payoutAccounts.create — bankAccountId: ${dto.bankAccountId}`);
    return this.nats.send('commerce', 'org.legalEntityParties.payoutAccounts.create', dto);
  }

  // Gives a scope a bank account to pay out to, its payout accounts switched off
  payoutChannelsCreate(dto: CreatePayoutChannelDto): Promise<CreateResponseDto<PayoutChannelDto>> {
    this.logger.log(`org.legalEntityParties.payoutChannels.create — bankAccountId: ${dto.bankAccountId}`);
    return this.nats.send('commerce', 'org.legalEntityParties.payoutChannels.create', dto);
  }

  // Updates a legal entity's tax registration, limited to the named legal entity when one is given; whether a site trades
  // under it fixes what it is
  updateRegistration(
    legalEntityId: string,
    id: string,
    dto: UpdateTaxRegistrationDto,
    usedBySites: boolean,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`org.legalEntityParties.registrations.update — id: ${id}`);
    return this.nats.send('commerce', 'org.legalEntityParties.registrations.update', {
      ...dto,
      id,
      legalEntityId,
      usedBySites,
    });
  }

  // Replaces a legal entity's bank account details, limited to the named legal entity when one is given
  updateBankAccount(legalEntityId: string, id: string, dto: PartyBankAccountFieldsDto): Promise<SuccessResponseDto> {
    this.logger.log(`org.legalEntityParties.bankAccounts.update — id: ${id}`);
    return this.nats.send('commerce', 'org.legalEntityParties.bankAccounts.update', { ...dto, id, legalEntityId });
  }

  // Changes a payout account's gateway account id
  payoutAccountsUpdate(id: string, dto: UpdatePayoutAccountDto): Promise<SuccessResponseDto> {
    this.logger.log(`org.legalEntityParties.payoutAccounts.update — id: ${id}`);
    return this.nats.send('commerce', 'org.legalEntityParties.payoutAccounts.update', { id, ...dto });
  }

  // Moves a payout channel to another bank account of its legal entity
  payoutChannelsUpdate(id: string, bankAccountId: string): Promise<SuccessResponseDto> {
    this.logger.log(`org.legalEntityParties.payoutChannels.update — id: ${id}, bankAccountId: ${bankAccountId}`);
    return this.nats.send('commerce', 'org.legalEntityParties.payoutChannels.update', { id, bankAccountId });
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

  // Switches one payout account of a payout channel's bank account on or off
  payoutChannelsSwitchAccount(id: string, payoutAccountId: string, switchedOn: boolean): Promise<SuccessResponseDto> {
    this.logger.log(
      `org.legalEntityParties.payoutChannels.switchAccount — id: ${id}, payoutAccountId: ${payoutAccountId}, switchedOn: ${switchedOn}`,
    );
    return this.nats.send('commerce', 'org.legalEntityParties.payoutChannels.switchAccount', {
      id,
      payoutAccountId,
      switchedOn,
    });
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

  // Resolves one table page of a bank account's payout accounts from a page request
  payoutAccountsTable(bankAccountId: string, page: TablePageRequest): Promise<PayoutAccountsPageResponseDto> {
    this.logger.log(`org.legalEntityParties.payoutAccounts.table — bankAccountId: ${bankAccountId}`);
    return this.nats.send('commerce', 'org.legalEntityParties.payoutAccounts.table', { bankAccountId, page });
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

  // Lists every payout account of a legal entity, across its bank accounts
  payoutAccountsList(legalEntityId: string): Promise<PayoutAccountDto[]> {
    this.logger.log(`org.legalEntityParties.payoutAccounts.list — legalEntityId: ${legalEntityId}`);
    return this.nats.send('commerce', 'org.legalEntityParties.payoutAccounts.list', { legalEntityId });
  }

  // Lists a legal entity's payout channels, its sites' included
  payoutChannelsList(legalEntityId: string): Promise<PayoutChannelDto[]> {
    this.logger.log(`org.legalEntityParties.payoutChannels.list — legalEntityId: ${legalEntityId}`);
    return this.nats.send('commerce', 'org.legalEntityParties.payoutChannels.list', { legalEntityId });
  }

  // Returns a bank account a payout can pay into: a legal entity's own and active, or a field error
  findBankAccountForPayout(bankAccountId: string): Promise<LegalEntityBankAccountResponseDto> {
    this.logger.log(`org.legalEntityParties.bankAccounts.findForPayout — bankAccountId: ${bankAccountId}`);
    return this.nats.send('commerce', 'org.legalEntityParties.bankAccounts.findForPayout', { bankAccountId });
  }

  // Removes a legal entity's party, refused while a supplier or a payout stands on it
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

  // Removes a payout account no payout channel uses, releasing its hold on the bank account
  payoutAccountsDelete(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`org.legalEntityParties.payoutAccounts.delete — id: ${id}`);
    return this.nats.send('commerce', 'org.legalEntityParties.payoutAccounts.delete', { id });
  }

  // Removes a payout channel and its hold on the bank account
  payoutChannelsDelete(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`org.legalEntityParties.payoutChannels.delete — id: ${id}`);
    return this.nats.send('commerce', 'org.legalEntityParties.payoutChannels.delete', { id });
  }

  // Removes the payout channels of a deleted site or app, with their holds
  payoutChannelsDeleteByScope(scope: { siteId: string } | { appId: string }): Promise<SuccessResponseDto> {
    this.logger.log(`org.legalEntityParties.payoutChannels.deleteByScope — ${JSON.stringify(scope)}`);
    return this.nats.send('commerce', 'org.legalEntityParties.payoutChannels.deleteByScope', scope);
  }
}
