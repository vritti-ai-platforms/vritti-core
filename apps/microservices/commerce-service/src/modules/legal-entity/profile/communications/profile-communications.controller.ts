import type { PartyCommunicationDto } from '@domain/party-communications/dto/entity/party-communication.dto';
import { PartyCommunicationInputDto } from '@domain/party-communications/dto/request/party-communication-input.dto';
import { UpdateCommunicationDto } from '@domain/party-communications/dto/request/update-communication.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { RpcNatsHeaders } from '@vritti/platform/tenancy/nats';
import { LeProfileCommunicationsService } from './services/profile-communications.service';

@Controller()
export class LeProfileCommunicationsController {
  private readonly logger = new Logger(LeProfileCommunicationsController.name);

  constructor(private readonly service: LeProfileCommunicationsService) {}

  // Creates a communication for the legal entity's party
  @MessagePattern({ cmd: 'le.profile.communications.create' })
  create(
    @Payload() dto: PartyCommunicationInputDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<CreateResponseDto<PartyCommunicationDto>> {
    this.logger.log(`profile.communications.create — legalEntityId: ${headers.legalEntityId}`);
    return this.service.create(headers.legalEntityId, dto);
  }

  // Updates a communication of the legal entity's party
  @MessagePattern({ cmd: 'le.profile.communications.update' })
  update(@Payload() dto: UpdateCommunicationDto, @RpcNatsHeaders() headers: NatsHeaders): Promise<SuccessResponseDto> {
    const { id, ...payload } = dto;
    this.logger.log(`profile.communications.update — id: ${id}`);
    return this.service.update(headers.legalEntityId, id, payload);
  }

  // Returns the paginated communications of the legal entity's party
  @MessagePattern({ cmd: 'le.profile.communications.table' })
  table(
    @Payload() state: TableState,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<{ result: PartyCommunicationDto[]; count: number }> {
    this.logger.log(`profile.communications.table — legalEntityId: ${headers.legalEntityId}`);
    return this.service.findForTable(headers.legalEntityId, state);
  }

  // Deletes a communication of the legal entity's party
  @MessagePattern({ cmd: 'le.profile.communications.delete' })
  delete(@Payload() data: { id: string }, @RpcNatsHeaders() headers: NatsHeaders): Promise<SuccessResponseDto> {
    this.logger.log(`profile.communications.delete — id: ${data.id}`);
    return this.service.delete(headers.legalEntityId, data.id);
  }
}
