import type { PartyIdentifierDto } from '@domain/party-identifiers/dto/entity/party-identifier.dto';
import { AddPartyIdentifierDto } from '@domain/party-identifiers/dto/request/add-party-identifier.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { RpcNatsHeaders } from '@vritti/platform/tenancy/nats';
import { LeEntityDetailsIdentifiersService } from './services/entity-details-identifiers.service';

@Controller()
export class LeEntityDetailsIdentifiersController {
  private readonly logger = new Logger(LeEntityDetailsIdentifiersController.name);

  constructor(private readonly service: LeEntityDetailsIdentifiersService) {}

  // Adds an identifier to the legal entity's party
  @MessagePattern({ cmd: 'le.entityDetails.identifiers.add' })
  add(
    @Payload() dto: AddPartyIdentifierDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<CreateResponseDto<PartyIdentifierDto>> {
    this.logger.log(`entityDetails.identifiers.add — legalEntityId: ${headers.legalEntityId}`);
    return this.service.add(headers.legalEntityId, dto);
  }

  // Returns the paginated identifiers of the legal entity's party
  @MessagePattern({ cmd: 'le.entityDetails.identifiers.table' })
  table(
    @Payload() state: TableState,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<{ result: PartyIdentifierDto[]; count: number }> {
    this.logger.log(`entityDetails.identifiers.table — legalEntityId: ${headers.legalEntityId}`);
    return this.service.findForTable(headers.legalEntityId, state);
  }

  // Removes an identifier from the legal entity's party
  @MessagePattern({ cmd: 'le.entityDetails.identifiers.remove' })
  remove(@Payload() data: { id: string }, @RpcNatsHeaders() headers: NatsHeaders): Promise<SuccessResponseDto> {
    this.logger.log(`entityDetails.identifiers.remove — id: ${data.id}`);
    return this.service.remove(headers.legalEntityId, data.id);
  }
}
