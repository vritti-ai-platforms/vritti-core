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
import { LeEntityDetailsBankAccountsService } from './services/entity-details-bank-accounts.service';

@Controller()
export class LeEntityDetailsBankAccountsController {
  private readonly logger = new Logger(LeEntityDetailsBankAccountsController.name);

  constructor(private readonly service: LeEntityDetailsBankAccountsService) {}

  // Creates a bank account for the legal entity's party
  @MessagePattern({ cmd: 'le.entityDetails.bankAccounts.create' })
  create(
    @Payload() dto: CreatePartyBankAccountFieldsDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<CreateResponseDto<PartyBankAccountDto>> {
    this.logger.log(`entityDetails.bankAccounts.create — legalEntityId: ${headers.legalEntityId}`);
    return this.service.create(headers.legalEntityId, dto);
  }

  // Replaces a bank account's details
  @MessagePattern({ cmd: 'le.entityDetails.bankAccounts.update' })
  update(
    @Payload() dto: UpdateCompanyBankAccountDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SuccessResponseDto> {
    const { id, ...payload } = dto;
    this.logger.log(`entityDetails.bankAccounts.update — id: ${id}`);
    return this.service.update(headers.legalEntityId, id, payload);
  }

  // Activates or retires a bank account
  @MessagePattern({ cmd: 'le.entityDetails.bankAccounts.setActive' })
  setActive(
    @Payload() data: { id: string; isActive: boolean },
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`entityDetails.bankAccounts.setActive — id: ${data.id}, isActive: ${data.isActive}`);
    return this.service.setActive(headers.legalEntityId, data.id, data.isActive);
  }

  // Returns the paginated bank accounts of the legal entity's party
  @MessagePattern({ cmd: 'le.entityDetails.bankAccounts.table' })
  table(
    @Payload() state: TableState,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<{ result: PartyBankAccountRowDto[]; count: number }> {
    this.logger.log(`entityDetails.bankAccounts.table — legalEntityId: ${headers.legalEntityId}`);
    return this.service.findForTable(headers.legalEntityId, state);
  }

  // Deletes a bank account
  @MessagePattern({ cmd: 'le.entityDetails.bankAccounts.delete' })
  delete(@Payload() data: { id: string }, @RpcNatsHeaders() headers: NatsHeaders): Promise<SuccessResponseDto> {
    this.logger.log(`entityDetails.bankAccounts.delete — id: ${data.id}`);
    return this.service.delete(headers.legalEntityId, data.id);
  }
}
