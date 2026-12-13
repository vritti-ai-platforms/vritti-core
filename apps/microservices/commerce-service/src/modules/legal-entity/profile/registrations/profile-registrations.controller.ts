import type { PartyTaxRegistrationDto } from '@domain/parties/dto/entity/party-tax-registration.dto';
import { CreatePartyRegistrationDto } from '@domain/parties/dto/request/create-party-registration.dto';
import { UpdateCompanyRegistrationDto } from '@domain/parties/dto/request/update-company-registration.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { RpcNatsHeaders } from '@vritti/platform/tenancy/nats';
import { LeProfileRegistrationsService } from './services/profile-registrations.service';

@Controller()
export class LeProfileRegistrationsController {
  private readonly logger = new Logger(LeProfileRegistrationsController.name);

  constructor(private readonly service: LeProfileRegistrationsService) {}

  // Creates a tax registration for the legal entity's party
  @MessagePattern({ cmd: 'le.profile.registrations.create' })
  create(
    @Payload() dto: CreatePartyRegistrationDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<CreateResponseDto<PartyTaxRegistrationDto>> {
    this.logger.log(`profile.registrations.create — legalEntityId: ${headers.legalEntityId}`);
    return this.service.create(headers.legalEntityId, dto);
  }

  // Updates a tax registration of the legal entity's party
  @MessagePattern({ cmd: 'le.profile.registrations.update' })
  update(
    @Payload() dto: UpdateCompanyRegistrationDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SuccessResponseDto> {
    const { id, ...payload } = dto;
    this.logger.log(`profile.registrations.update — id: ${id}`);
    return this.service.update(headers.legalEntityId, id, payload);
  }

  // Activates or retires a tax registration of the legal entity's party
  @MessagePattern({ cmd: 'le.profile.registrations.setActive' })
  setActive(
    @Payload() data: { id: string; isActive: boolean },
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`profile.registrations.setActive — id: ${data.id}, isActive: ${data.isActive}`);
    return this.service.setActive(headers.legalEntityId, data.id, data.isActive);
  }

  // Returns the paginated tax registrations of the legal entity's party
  @MessagePattern({ cmd: 'le.profile.registrations.table' })
  table(
    @Payload() state: TableState,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<{ result: PartyTaxRegistrationDto[]; count: number }> {
    this.logger.log(`profile.registrations.table — legalEntityId: ${headers.legalEntityId}`);
    return this.service.findForTable(headers.legalEntityId, state);
  }

  // Deletes a tax registration of the legal entity's party
  @MessagePattern({ cmd: 'le.profile.registrations.delete' })
  delete(@Payload() data: { id: string }, @RpcNatsHeaders() headers: NatsHeaders): Promise<SuccessResponseDto> {
    this.logger.log(`profile.registrations.delete — id: ${data.id}`);
    return this.service.delete(headers.legalEntityId, data.id);
  }
}
