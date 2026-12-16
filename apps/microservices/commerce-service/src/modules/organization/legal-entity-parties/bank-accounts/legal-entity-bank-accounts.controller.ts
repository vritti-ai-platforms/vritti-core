import type { LegalEntityBankAccountDto } from '@domain/party-bank-accounts/dto/entity/legal-entity-bank-account.dto';
import { CreateLegalEntityBankAccountDto } from '@domain/party-bank-accounts/dto/request/create-legal-entity-bank-account.dto';
import { UpdateLegalEntityBankAccountDto } from '@domain/party-bank-accounts/dto/request/update-legal-entity-bank-account.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TablePageRequest } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { LegalEntityBankAccountsService } from './services/legal-entity-bank-accounts.service';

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

  // Replaces a legal entity account's details
  @MessagePattern({ cmd: 'org.legalEntityParties.bankAccounts.update' })
  update(@Payload() dto: UpdateLegalEntityBankAccountDto): Promise<SuccessResponseDto> {
    this.logger.log(`legalEntityParties.bankAccounts.update — id: ${dto.id}`);
    return this.service.update(dto);
  }

  // Activates or retires a legal entity account
  @MessagePattern({ cmd: 'org.legalEntityParties.bankAccounts.setActive' })
  setActive(@Payload() data: { id: string; isActive: boolean; legalEntityId: string }): Promise<SuccessResponseDto> {
    this.logger.log(`legalEntityParties.bankAccounts.setActive — id: ${data.id}, isActive: ${data.isActive}`);
    return this.service.setActive(data.id, data.isActive, data.legalEntityId);
  }

  // Returns a legal entity party's account
  @MessagePattern({ cmd: 'org.legalEntityParties.bankAccounts.findById' })
  findById(@Payload() data: { id: string; legalEntityId: string }): Promise<LegalEntityBankAccountDto> {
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

  // Lists a legal entity's accounts
  @MessagePattern({ cmd: 'org.legalEntityParties.bankAccounts.list' })
  list(@Payload() data: { legalEntityId: string }): Promise<LegalEntityBankAccountDto[]> {
    this.logger.log(`legalEntityParties.bankAccounts.list — legalEntityId: ${data.legalEntityId}`);
    return this.service.list(data.legalEntityId);
  }

  // Removes a legal entity account no payout holds
  @MessagePattern({ cmd: 'org.legalEntityParties.bankAccounts.delete' })
  delete(@Payload() data: { id: string; legalEntityId: string }): Promise<SuccessResponseDto> {
    this.logger.log(`legalEntityParties.bankAccounts.delete — id: ${data.id}`);
    return this.service.delete(data.id, data.legalEntityId);
  }
}
