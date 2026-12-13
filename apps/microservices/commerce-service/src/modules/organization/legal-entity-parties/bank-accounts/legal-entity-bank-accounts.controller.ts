import type { LegalEntityBankAccountDto } from '@domain/party-bank-accounts/dto/entity/legal-entity-bank-account.dto';
import { CreateLegalEntityBankAccountDto } from '@domain/party-bank-accounts/dto/request/create-legal-entity-bank-account.dto';
import { ImportLegalEntityBankAccountDto } from '@domain/party-bank-accounts/dto/request/import-legal-entity-bank-account.dto';
import {
  PLACE_BANK_ACCOUNT_HOLD_DTOS,
  type PlaceBankAccountHoldDto,
} from '@domain/party-bank-accounts/dto/request/place-bank-account-hold.dto';
import { ReleaseBankAccountHoldDto } from '@domain/party-bank-accounts/dto/request/release-bank-account-hold.dto';
import { UpdateLegalEntityBankAccountDto } from '@domain/party-bank-accounts/dto/request/update-legal-entity-bank-account.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TablePageRequest } from '@vritti/api-sdk/data-table';
import { DiscriminatedPayload } from '@vritti/api-sdk/nats';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import {
  type ImportedLegalEntityBankAccount,
  LegalEntityBankAccountsService,
} from './services/legal-entity-bank-accounts.service';

@Controller()
export class LegalEntityBankAccountsController {
  private readonly logger = new Logger(LegalEntityBankAccountsController.name);

  constructor(private readonly service: LegalEntityBankAccountsService) {}

  // Adds a bank account to a legal entity's party
  @MessagePattern({ cmd: 'org.legalEntityParties.bankAccounts.create' })
  create(@Payload() dto: CreateLegalEntityBankAccountDto): Promise<CreateResponseDto<LegalEntityBankAccountDto>> {
    this.logger.log(`legalEntityParties.bankAccounts.create — legalEntityId: ${dto.legalEntityId}`);
    return this.service.create(dto);
  }

  // Brings a core bank account in under its own id
  @MessagePattern({ cmd: 'org.legalEntityParties.bankAccounts.import' })
  import(@Payload() dto: ImportLegalEntityBankAccountDto): Promise<ImportedLegalEntityBankAccount> {
    this.logger.log(`legalEntityParties.bankAccounts.import — id: ${dto.id}, legalEntityId: ${dto.legalEntityId}`);
    return this.service.import(dto);
  }

  // Changes some of a legal entity account's details
  @MessagePattern({ cmd: 'org.legalEntityParties.bankAccounts.update' })
  update(@Payload() dto: UpdateLegalEntityBankAccountDto): Promise<SuccessResponseDto> {
    this.logger.log(`legalEntityParties.bankAccounts.update — id: ${dto.id}`);
    return this.service.update(dto);
  }

  // Holds an account for a payout account or payout channel
  @MessagePattern({ cmd: 'org.legalEntityParties.bankAccounts.placeHold' })
  placeHold(
    @DiscriminatedPayload('holderType', PLACE_BANK_ACCOUNT_HOLD_DTOS) dto: PlaceBankAccountHoldDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(
      `legalEntityParties.bankAccounts.placeHold — ${dto.holderType} ${dto.holderId} on ${dto.bankAccountId}`,
    );
    return this.service.placeHold(dto);
  }

  // Lifts a payout's hold
  @MessagePattern({ cmd: 'org.legalEntityParties.bankAccounts.releaseHold' })
  releaseHold(@Payload() dto: ReleaseBankAccountHoldDto): Promise<SuccessResponseDto> {
    this.logger.log(`legalEntityParties.bankAccounts.releaseHold — ${dto.holderType} ${dto.holderId}`);
    return this.service.releaseHold(dto.holderType, dto.holderId);
  }

  // Returns a legal entity party's account
  @MessagePattern({ cmd: 'org.legalEntityParties.bankAccounts.findById' })
  findById(@Payload() data: { id: string; legalEntityId?: string }): Promise<LegalEntityBankAccountDto> {
    this.logger.log(`legalEntityParties.bankAccounts.findById — id: ${data.id}`);
    return this.service.findById(data.id, data.legalEntityId);
  }

  // Returns a page of a legal entity's accounts from the page request cloud sends
  @MessagePattern({ cmd: 'org.legalEntityParties.bankAccounts.table' })
  table(
    @Payload() data: { legalEntityId: string; page: TablePageRequest },
  ): Promise<{ result: LegalEntityBankAccountDto[]; count: number }> {
    this.logger.log(`legalEntityParties.bankAccounts.table — legalEntityId: ${data.legalEntityId}`);
    return this.service.findForTable(data.legalEntityId, data.page);
  }

  // Returns the active legal entity account a payout may pay into
  @MessagePattern({ cmd: 'org.legalEntityParties.bankAccounts.findForPayout' })
  findForPayout(@Payload() data: { bankAccountId: string }): Promise<LegalEntityBankAccountDto> {
    this.logger.log(`legalEntityParties.bankAccounts.findForPayout — bankAccountId: ${data.bankAccountId}`);
    return this.service.findForPayout(data.bankAccountId);
  }

  // Returns the listed legal entity accounts
  @MessagePattern({ cmd: 'org.legalEntityParties.bankAccounts.findByIds' })
  findByIds(@Payload() data: { ids: string[] }): Promise<LegalEntityBankAccountDto[]> {
    this.logger.log(`legalEntityParties.bankAccounts.findByIds — ${data.ids.length} ids`);
    return this.service.findByIds(data.ids);
  }

  // Lists a legal entity's accounts
  @MessagePattern({ cmd: 'org.legalEntityParties.bankAccounts.list' })
  list(@Payload() data: { legalEntityId: string }): Promise<LegalEntityBankAccountDto[]> {
    this.logger.log(`legalEntityParties.bankAccounts.list — legalEntityId: ${data.legalEntityId}`);
    return this.service.list(data.legalEntityId);
  }

  // Removes a legal entity account no payout holds
  @MessagePattern({ cmd: 'org.legalEntityParties.bankAccounts.delete' })
  delete(@Payload() data: { id: string; legalEntityId?: string }): Promise<SuccessResponseDto> {
    this.logger.log(`legalEntityParties.bankAccounts.delete — id: ${data.id}`);
    return this.service.delete(data.id, data.legalEntityId);
  }
}
