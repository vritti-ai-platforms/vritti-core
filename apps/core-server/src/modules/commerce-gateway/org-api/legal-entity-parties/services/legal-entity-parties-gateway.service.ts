import type {
  BankAccountHold,
  BankAccountHolderType,
} from '@commerce/legal-entity-parties/dto/request/bank-account-hold';
import type {
  LegalEntityBankAccountChanges,
  LegalEntityBankAccountFields,
} from '@commerce/legal-entity-parties/dto/request/legal-entity-bank-account-fields';
import type { EnsureLegalEntityPartyResponseDto } from '@commerce/legal-entity-parties/dto/response/ensure-legal-entity-party-response.dto';
import type { ImportLegalEntityBankAccountResponseDto } from '@commerce/legal-entity-parties/dto/response/import-legal-entity-bank-account-response.dto';
import type { LegalEntityBankAccountResponseDto } from '@commerce/legal-entity-parties/dto/response/legal-entity-bank-account-response.dto';
import type { LegalEntityBankAccountsPageResponseDto } from '@commerce/legal-entity-parties/dto/response/legal-entity-bank-accounts-page-response.dto';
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
  createRegistration(dto: CreateTaxRegistrationDto): Promise<CreateResponseDto<TaxRegistrationResponseDto>> {
    this.logger.log(
      `org.legalEntityParties.registrations.create — legalEntityId: ${dto.legalEntityId}, number: ${dto.registrationNumber}`,
    );
    return this.nats.send('commerce', 'org.legalEntityParties.registrations.create', dto);
  }

  // Adds a bank account to a legal entity's party
  createBankAccount(
    legalEntityId: string,
    fields: LegalEntityBankAccountFields,
  ): Promise<CreateResponseDto<LegalEntityBankAccountResponseDto>> {
    this.logger.log(`org.legalEntityParties.bankAccounts.create — legalEntityId: ${legalEntityId}`);
    return this.nats.send('commerce', 'org.legalEntityParties.bankAccounts.create', { legalEntityId, ...fields });
  }

  // Copies a bank account onto a legal entity's party under the same id, leaving one already there untouched
  importBankAccount(
    id: string,
    legalEntityId: string,
    fields: LegalEntityBankAccountFields,
  ): Promise<ImportLegalEntityBankAccountResponseDto> {
    this.logger.log(`org.legalEntityParties.bankAccounts.import — id: ${id}, legalEntityId: ${legalEntityId}`);
    return this.nats.send('commerce', 'org.legalEntityParties.bankAccounts.import', { id, legalEntityId, ...fields });
  }

  // Updates a legal entity's tax registration, limited to the named legal entity when one is given
  updateRegistration(id: string, dto: UpdateTaxRegistrationDto, legalEntityId?: string): Promise<SuccessResponseDto> {
    this.logger.log(`org.legalEntityParties.registrations.update — id: ${id}`);
    return this.nats.send('commerce', 'org.legalEntityParties.registrations.update', { id, legalEntityId, ...dto });
  }

  // Changes the given fields of a legal entity's bank account, limited to the named legal entity when one is given
  updateBankAccount(
    id: string,
    changes: LegalEntityBankAccountChanges,
    legalEntityId?: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`org.legalEntityParties.bankAccounts.update — id: ${id}`);
    return this.nats.send('commerce', 'org.legalEntityParties.bankAccounts.update', { id, legalEntityId, ...changes });
  }

  // Creates the legal entity's party, or brings its name and country in line with the legal entity
  ensure(legalEntityId: string, name: string, countryCode: string): Promise<EnsureLegalEntityPartyResponseDto> {
    this.logger.log(`org.legalEntityParties.ensure — legalEntityId: ${legalEntityId}`);
    return this.nats.send('commerce', 'org.legalEntityParties.ensure', { legalEntityId, name, countryCode });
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

  // Returns a legal entity's tax registration
  findRegistrationById(id: string): Promise<TaxRegistrationResponseDto> {
    this.logger.log(`org.legalEntityParties.registrations.findById — id: ${id}`);
    return this.nats.send('commerce', 'org.legalEntityParties.registrations.findById', { id });
  }

  // Returns a legal entity's bank account, limited to the named legal entity when one is given
  findBankAccountById(id: string, legalEntityId?: string): Promise<LegalEntityBankAccountResponseDto> {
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
  deleteBankAccount(id: string, legalEntityId?: string): Promise<SuccessResponseDto> {
    this.logger.log(`org.legalEntityParties.bankAccounts.delete — id: ${id}`);
    return this.nats.send('commerce', 'org.legalEntityParties.bankAccounts.delete', { id, legalEntityId });
  }
}
