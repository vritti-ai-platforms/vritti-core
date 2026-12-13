import type { PartyBankAccountDto } from '@domain/party-bank-accounts/dto/entity/party-bank-account.dto';
import type { PartyBankAccountRowDto } from '@domain/party-bank-accounts/dto/entity/party-bank-account-row.dto';
import { CreatePartyBankAccountFieldsDto } from '@domain/party-bank-accounts/dto/request/create-party-bank-account-fields.dto';
import { UpdateCompanyBankAccountDto } from '@domain/party-bank-accounts/dto/request/update-company-bank-account.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { RpcNatsHeaders } from '@vritti/platform/tenancy/nats';
import { LeProfileBankAccountsService } from './services/profile-bank-accounts.service';

@Controller()
export class LeProfileBankAccountsController {
  private readonly logger = new Logger(LeProfileBankAccountsController.name);

  constructor(private readonly service: LeProfileBankAccountsService) {}

  // Creates a bank account for the legal entity's party
  @MessagePattern({ cmd: 'le.profile.bankAccounts.create' })
  create(
    @Payload() dto: CreatePartyBankAccountFieldsDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<CreateResponseDto<PartyBankAccountDto>> {
    this.logger.log(`profile.bankAccounts.create — legalEntityId: ${headers.legalEntityId}`);
    return this.service.create(headers.legalEntityId, dto);
  }

  // Replaces a bank account's details
  @MessagePattern({ cmd: 'le.profile.bankAccounts.update' })
  update(
    @Payload() dto: UpdateCompanyBankAccountDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SuccessResponseDto> {
    const { id, ...payload } = dto;
    this.logger.log(`profile.bankAccounts.update — id: ${id}`);
    return this.service.update(headers.legalEntityId, id, payload);
  }

  // Activates or retires a bank account
  @MessagePattern({ cmd: 'le.profile.bankAccounts.setActive' })
  setActive(
    @Payload() data: { id: string; isActive: boolean },
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`profile.bankAccounts.setActive — id: ${data.id}, isActive: ${data.isActive}`);
    return this.service.setActive(headers.legalEntityId, data.id, data.isActive);
  }

  // Returns the paginated bank accounts of the legal entity's party
  @MessagePattern({ cmd: 'le.profile.bankAccounts.table' })
  table(
    @Payload() state: TableState,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<{ result: PartyBankAccountRowDto[]; count: number }> {
    this.logger.log(`profile.bankAccounts.table — legalEntityId: ${headers.legalEntityId}`);
    return this.service.findForTable(headers.legalEntityId, state);
  }

  // Deletes a bank account
  @MessagePattern({ cmd: 'le.profile.bankAccounts.delete' })
  delete(@Payload() data: { id: string }, @RpcNatsHeaders() headers: NatsHeaders): Promise<SuccessResponseDto> {
    this.logger.log(`profile.bankAccounts.delete — id: ${data.id}`);
    return this.service.delete(headers.legalEntityId, data.id);
  }
}
