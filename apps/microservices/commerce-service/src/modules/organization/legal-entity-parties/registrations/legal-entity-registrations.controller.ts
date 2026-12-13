import type { LegalEntityTaxRegistrationDto } from '@domain/parties/dto/entity/legal-entity-tax-registration.dto';
import { CreateLegalEntityRegistrationDto } from '@domain/parties/dto/request/create-legal-entity-registration.dto';
import { UpdateLegalEntityRegistrationDto } from '@domain/parties/dto/request/update-legal-entity-registration.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TablePageRequest } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { LegalEntityRegistrationsService } from './services/legal-entity-registrations.service';

@Controller()
export class LegalEntityRegistrationsController {
  private readonly logger = new Logger(LegalEntityRegistrationsController.name);

  constructor(private readonly service: LegalEntityRegistrationsService) {}

  // Adds a tax registration to a legal entity's party
  @MessagePattern({ cmd: 'org.legalEntityParties.registrations.create' })
  create(@Payload() dto: CreateLegalEntityRegistrationDto): Promise<CreateResponseDto<LegalEntityTaxRegistrationDto>> {
    this.logger.log(`legalEntityParties.registrations.create — legalEntityId: ${dto.legalEntityId}`);
    return this.service.create(dto);
  }

  // Updates a legal entity's tax registration
  @MessagePattern({ cmd: 'org.legalEntityParties.registrations.update' })
  update(@Payload() dto: UpdateLegalEntityRegistrationDto): Promise<SuccessResponseDto> {
    this.logger.log(`legalEntityParties.registrations.update — id: ${dto.id}`);
    return this.service.update(dto);
  }

  // Returns one legal entity party's tax registration
  @MessagePattern({ cmd: 'org.legalEntityParties.registrations.findById' })
  findById(@Payload() data: { id: string }): Promise<LegalEntityTaxRegistrationDto> {
    this.logger.log(`legalEntityParties.registrations.findById — id: ${data.id}`);
    return this.service.findById(data.id);
  }

  // Returns a page of a legal entity's tax registrations from the page request cloud sends
  @MessagePattern({ cmd: 'org.legalEntityParties.registrations.table' })
  table(
    @Payload() data: { legalEntityId: string; page: TablePageRequest },
  ): Promise<{ result: LegalEntityTaxRegistrationDto[]; count: number }> {
    this.logger.log(`legalEntityParties.registrations.table — legalEntityId: ${data.legalEntityId}`);
    return this.service.findForTable(data.legalEntityId, data.page);
  }

  // Lists a legal entity's tax registrations
  @MessagePattern({ cmd: 'org.legalEntityParties.registrations.list' })
  list(@Payload() data: { legalEntityId: string }): Promise<LegalEntityTaxRegistrationDto[]> {
    this.logger.log(`legalEntityParties.registrations.list — legalEntityId: ${data.legalEntityId}`);
    return this.service.list(data.legalEntityId);
  }

  // Lists every legal entity's tax registrations in the organization
  @MessagePattern({ cmd: 'org.legalEntityParties.registrations.listAll' })
  listAll(): Promise<LegalEntityTaxRegistrationDto[]> {
    this.logger.log('legalEntityParties.registrations.listAll');
    return this.service.listAll();
  }

  // Removes a tax registration of the named legal entity
  @MessagePattern({ cmd: 'org.legalEntityParties.registrations.delete' })
  delete(@Payload() data: { id: string; legalEntityId: string }): Promise<SuccessResponseDto> {
    this.logger.log(`legalEntityParties.registrations.delete — id: ${data.id}, legalEntityId: ${data.legalEntityId}`);
    return this.service.delete(data.id, data.legalEntityId);
  }
}
