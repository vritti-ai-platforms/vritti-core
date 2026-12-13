import type { PartyAddressDto } from '@domain/party-addresses/dto/entity/party-address.dto';
import { AddPartyAddressDto } from '@domain/party-addresses/dto/request/add-party-address.dto';
import { UpdateAddressDto } from '@domain/party-addresses/dto/request/update-address.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { RpcNatsHeaders } from '@vritti/platform/tenancy/nats';
import { LeEntityDetailsAddressesService } from './services/entity-details-addresses.service';

@Controller()
export class LeEntityDetailsAddressesController {
  private readonly logger = new Logger(LeEntityDetailsAddressesController.name);

  constructor(private readonly service: LeEntityDetailsAddressesService) {}

  // Adds an address to the legal entity's party
  @MessagePattern({ cmd: 'le.entityDetails.addresses.add' })
  add(
    @Payload() dto: AddPartyAddressDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<CreateResponseDto<PartyAddressDto>> {
    this.logger.log(`entityDetails.addresses.add — legalEntityId: ${headers.legalEntityId}`);
    return this.service.add(headers.legalEntityId, dto);
  }

  // Updates an address of the legal entity's party
  @MessagePattern({ cmd: 'le.entityDetails.addresses.update' })
  update(@Payload() dto: UpdateAddressDto, @RpcNatsHeaders() headers: NatsHeaders): Promise<SuccessResponseDto> {
    const { id, ...payload } = dto;
    this.logger.log(`entityDetails.addresses.update — id: ${id}`);
    return this.service.update(headers.legalEntityId, id, payload);
  }

  // Returns the paginated addresss of the legal entity's party
  @MessagePattern({ cmd: 'le.entityDetails.addresses.table' })
  table(
    @Payload() state: TableState,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<{ result: PartyAddressDto[]; count: number }> {
    this.logger.log(`entityDetails.addresses.table — legalEntityId: ${headers.legalEntityId}`);
    return this.service.findForTable(headers.legalEntityId, state);
  }

  // Removes an address from the legal entity's party
  @MessagePattern({ cmd: 'le.entityDetails.addresses.remove' })
  remove(@Payload() data: { id: string }, @RpcNatsHeaders() headers: NatsHeaders): Promise<SuccessResponseDto> {
    this.logger.log(`entityDetails.addresses.remove — id: ${data.id}`);
    return this.service.remove(headers.legalEntityId, data.id);
  }
}
