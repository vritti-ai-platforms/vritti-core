import type { PartyTaxRegistrationDto } from '@domain/parties/dto/entity/party-tax-registration.dto';
import { CreatePartyRegistrationDto } from '@domain/parties/dto/request/create-party-registration.dto';
import { UpdateEntityDetailsRegistrationDto } from '@domain/parties/dto/request/update-entity-details-registration.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { RpcNatsHeaders } from '@vritti/platform/tenancy/nats';
import { LeEntityDetailsRegistrationsService } from './services/entity-details-registrations.service';

@Controller()
export class LeEntityDetailsRegistrationsController {
  private readonly logger = new Logger(LeEntityDetailsRegistrationsController.name);

  constructor(private readonly service: LeEntityDetailsRegistrationsService) {}

  // Creates a tax registration for the legal entity's party
  @MessagePattern({ cmd: 'le.entityDetails.registrations.create' })
  create(
    @Payload() dto: CreatePartyRegistrationDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<CreateResponseDto<PartyTaxRegistrationDto>> {
    this.logger.log(`entityDetails.registrations.create — legalEntityId: ${headers.legalEntityId}`);
    return this.service.create(headers.legalEntityId, dto);
  }

  // Updates a tax registration of the legal entity's party
  @MessagePattern({ cmd: 'le.entityDetails.registrations.update' })
  update(
    @Payload() dto: UpdateEntityDetailsRegistrationDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SuccessResponseDto> {
    const { id, ...payload } = dto;
    this.logger.log(`entityDetails.registrations.update — id: ${id}`);
    return this.service.update(headers.legalEntityId, id, payload);
  }

  // Activates or retires a tax registration of the legal entity's party
  @MessagePattern({ cmd: 'le.entityDetails.registrations.setActive' })
  setActive(
    @Payload() data: { id: string; isActive: boolean },
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`entityDetails.registrations.setActive — id: ${data.id}, isActive: ${data.isActive}`);
    return this.service.setActive(headers.legalEntityId, data.id, data.isActive);
  }

  // Returns the paginated tax registrations of the legal entity's party
  @MessagePattern({ cmd: 'le.entityDetails.registrations.table' })
  table(
    @Payload() state: TableState,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<{ result: PartyTaxRegistrationDto[]; count: number }> {
    this.logger.log(`entityDetails.registrations.table — legalEntityId: ${headers.legalEntityId}`);
    return this.service.findForTable(headers.legalEntityId, state);
  }

  // Deletes a tax registration of the legal entity's party
  @MessagePattern({ cmd: 'le.entityDetails.registrations.delete' })
  delete(@Payload() data: { id: string }, @RpcNatsHeaders() headers: NatsHeaders): Promise<SuccessResponseDto> {
    this.logger.log(`entityDetails.registrations.delete — id: ${data.id}`);
    return this.service.delete(headers.legalEntityId, data.id);
  }
}
