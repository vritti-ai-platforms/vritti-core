import type { PartyAddressDto } from '@domain/party-addresses/dto/entity/party-address.dto';
import { AddPartyAddressDto } from '@domain/party-addresses/dto/request/add-party-address.dto';
import { UpdateAddressDto } from '@domain/party-addresses/dto/request/update-address.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { RpcNatsHeaders } from '@vritti/platform/tenancy/nats';
import { LeProfileAddressesService } from './services/profile-addresses.service';

@Controller()
export class LeProfileAddressesController {
  private readonly logger = new Logger(LeProfileAddressesController.name);

  constructor(private readonly service: LeProfileAddressesService) {}

  // Adds an address to the legal entity's party
  @MessagePattern({ cmd: 'le.profile.addresses.add' })
  add(
    @Payload() dto: AddPartyAddressDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<CreateResponseDto<PartyAddressDto>> {
    this.logger.log(`profile.addresses.add — legalEntityId: ${headers.legalEntityId}`);
    return this.service.add(headers.legalEntityId, dto);
  }

  // Updates an address of the legal entity's party
  @MessagePattern({ cmd: 'le.profile.addresses.update' })
  update(@Payload() dto: UpdateAddressDto, @RpcNatsHeaders() headers: NatsHeaders): Promise<SuccessResponseDto> {
    const { id, ...payload } = dto;
    this.logger.log(`profile.addresses.update — id: ${id}`);
    return this.service.update(headers.legalEntityId, id, payload);
  }

  // Returns the paginated addresss of the legal entity's party
  @MessagePattern({ cmd: 'le.profile.addresses.table' })
  table(
    @Payload() state: TableState,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<{ result: PartyAddressDto[]; count: number }> {
    this.logger.log(`profile.addresses.table — legalEntityId: ${headers.legalEntityId}`);
    return this.service.findForTable(headers.legalEntityId, state);
  }

  // Removes an address from the legal entity's party
  @MessagePattern({ cmd: 'le.profile.addresses.remove' })
  remove(@Payload() data: { id: string }, @RpcNatsHeaders() headers: NatsHeaders): Promise<SuccessResponseDto> {
    this.logger.log(`profile.addresses.remove — id: ${data.id}`);
    return this.service.remove(headers.legalEntityId, data.id);
  }
}
