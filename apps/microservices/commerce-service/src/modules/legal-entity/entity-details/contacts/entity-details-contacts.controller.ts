import type { PartyRelationshipDto } from '@domain/party-relationships/dto/entity/party-relationship.dto';
import { AddPartyContactDto } from '@domain/party-relationships/dto/request/add-party-contact.dto';
import { UpdateCompanyContactDto } from '@domain/party-relationships/dto/request/update-company-contact.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { RpcNatsHeaders } from '@vritti/platform/tenancy/nats';
import { LeEntityDetailsContactsService } from './services/entity-details-contacts.service';

@Controller()
export class LeEntityDetailsContactsController {
  private readonly logger = new Logger(LeEntityDetailsContactsController.name);

  constructor(private readonly service: LeEntityDetailsContactsService) {}

  // Links a person as a contact of the legal entity's party
  @MessagePattern({ cmd: 'le.entityDetails.contacts.add' })
  add(
    @Payload() dto: AddPartyContactDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<CreateResponseDto<PartyRelationshipDto>> {
    this.logger.log(`entityDetails.contacts.add — legalEntityId: ${headers.legalEntityId}`);
    return this.service.add(headers.legalEntityId, dto);
  }

  // Updates a contact of the legal entity's party
  @MessagePattern({ cmd: 'le.entityDetails.contacts.update' })
  update(@Payload() dto: UpdateCompanyContactDto, @RpcNatsHeaders() headers: NatsHeaders): Promise<SuccessResponseDto> {
    const { id, ...payload } = dto;
    this.logger.log(`entityDetails.contacts.update — id: ${id}`);
    return this.service.update(headers.legalEntityId, id, payload);
  }

  // Returns the paginated contacts of the legal entity's party
  @MessagePattern({ cmd: 'le.entityDetails.contacts.table' })
  table(
    @Payload() state: TableState,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<{ result: PartyRelationshipDto[]; count: number }> {
    this.logger.log(`entityDetails.contacts.table — legalEntityId: ${headers.legalEntityId}`);
    return this.service.findForTable(headers.legalEntityId, state);
  }

  // Removes a contact from the legal entity's party
  @MessagePattern({ cmd: 'le.entityDetails.contacts.remove' })
  remove(@Payload() data: { id: string }, @RpcNatsHeaders() headers: NatsHeaders): Promise<SuccessResponseDto> {
    this.logger.log(`entityDetails.contacts.remove — id: ${data.id}`);
    return this.service.remove(headers.legalEntityId, data.id);
  }
}
