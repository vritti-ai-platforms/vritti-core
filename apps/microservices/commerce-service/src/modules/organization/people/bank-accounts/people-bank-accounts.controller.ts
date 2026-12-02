import type { PartyBankAccountDto } from '@domain/party-bank-accounts/dto/entity/party-bank-account.dto';
import type { PartyBankAccountRowDto } from '@domain/party-bank-accounts/dto/entity/party-bank-account-row.dto';
import { CreatePersonBankAccountDto } from '@domain/party-bank-accounts/dto/request/create-person-bank-account.dto';
import { UpdateCompanyBankAccountDto } from '@domain/party-bank-accounts/dto/request/update-company-bank-account.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { PeopleBankAccountsService } from './services/people-bank-accounts.service';

@Controller()
export class PeopleBankAccountsController {
  private readonly logger = new Logger(PeopleBankAccountsController.name);

  constructor(private readonly service: PeopleBankAccountsService) {}

  // Creates a bank account for a person
  @MessagePattern({ cmd: 'org.people.bankAccounts.create' })
  create(@Payload() dto: CreatePersonBankAccountDto): Promise<CreateResponseDto<PartyBankAccountDto>> {
    const { personId, ...payload } = dto;
    this.logger.log(`people.bankAccounts.create — personId: ${personId}`);
    return this.service.create(personId, payload);
  }

  // Updates a bank account by ID
  @MessagePattern({ cmd: 'org.people.bankAccounts.update' })
  update(@Payload() dto: UpdateCompanyBankAccountDto): Promise<SuccessResponseDto> {
    const { id, ...payload } = dto;
    this.logger.log(`people.bankAccounts.update — id: ${id}`);
    return this.service.update(id, payload);
  }

  // Activates or retires a bank account
  @MessagePattern({ cmd: 'org.people.bankAccounts.setActive' })
  setActive(@Payload() data: { id: string; isActive: boolean }): Promise<SuccessResponseDto> {
    this.logger.log(`people.bankAccounts.setActive — id: ${data.id}, isActive: ${data.isActive}`);
    return this.service.setActive(data.id, data.isActive);
  }

  // Returns the paginated bank accounts of a person
  @MessagePattern({ cmd: 'org.people.bankAccounts.table' })
  table(
    @Payload() data: { personId: string } & TableState,
  ): Promise<{ result: PartyBankAccountRowDto[]; count: number }> {
    const { personId, ...state } = data;
    this.logger.log(`people.bankAccounts.table — personId: ${personId}`);
    return this.service.findForTable(personId, state);
  }

  // Deletes a bank account by ID
  @MessagePattern({ cmd: 'org.people.bankAccounts.delete' })
  delete(@Payload() data: { id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`people.bankAccounts.delete — id: ${data.id}`);
    return this.service.delete(data.id);
  }
}
