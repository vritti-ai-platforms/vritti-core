import type { PartyIdentifierDto } from '@domain/party-identifiers/dto/entity/party-identifier.dto';
import { AddPartyIdentifierDto } from '@domain/party-identifiers/dto/request/add-party-identifier.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { RpcNatsHeaders } from '@vritti/platform/tenancy/nats';
import { LeProfileIdentifiersService } from './services/profile-identifiers.service';

@Controller()
export class LeProfileIdentifiersController {
  private readonly logger = new Logger(LeProfileIdentifiersController.name);

  constructor(private readonly service: LeProfileIdentifiersService) {}

  // Adds an identifier to the legal entity's party
  @MessagePattern({ cmd: 'le.profile.identifiers.add' })
  add(
    @Payload() dto: AddPartyIdentifierDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<CreateResponseDto<PartyIdentifierDto>> {
    this.logger.log(`profile.identifiers.add — legalEntityId: ${headers.legalEntityId}`);
    return this.service.add(headers.legalEntityId, dto);
  }

  // Returns the paginated identifiers of the legal entity's party
  @MessagePattern({ cmd: 'le.profile.identifiers.table' })
  table(
    @Payload() state: TableState,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<{ result: PartyIdentifierDto[]; count: number }> {
    this.logger.log(`profile.identifiers.table — legalEntityId: ${headers.legalEntityId}`);
    return this.service.findForTable(headers.legalEntityId, state);
  }

  // Removes an identifier from the legal entity's party
  @MessagePattern({ cmd: 'le.profile.identifiers.remove' })
  remove(@Payload() data: { id: string }, @RpcNatsHeaders() headers: NatsHeaders): Promise<SuccessResponseDto> {
    this.logger.log(`profile.identifiers.remove — id: ${data.id}`);
    return this.service.remove(headers.legalEntityId, data.id);
  }
}
