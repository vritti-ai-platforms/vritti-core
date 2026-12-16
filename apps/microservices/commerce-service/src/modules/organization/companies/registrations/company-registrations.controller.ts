import type { PartyTaxRegistrationDto } from '@domain/parties/dto/entity/party-tax-registration.dto';
import { CreateCompanyRegistrationDto } from '@domain/parties/dto/request/create-company-registration.dto';
import { UpdateCompanyRegistrationDto } from '@domain/parties/dto/request/update-company-registration.dto';
import { PartiesDomainService } from '@domain/parties/services/parties.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

@Controller()
export class CompanyRegistrationsController {
  private readonly logger = new Logger(CompanyRegistrationsController.name);

  constructor(private readonly service: PartiesDomainService) {}

  // Creates a tax registration for a company
  @MessagePattern({ cmd: 'org.companies.registrations.create' })
  async create(@Payload() dto: CreateCompanyRegistrationDto): Promise<CreateResponseDto<PartyTaxRegistrationDto>> {
    const { companyId, ...payload } = dto;
    this.logger.log(`companies.registrations.create — companyId: ${companyId}`);
    return this.service.createRegistration(companyId, payload);
  }

  // Updates a tax registration by ID
  @MessagePattern({ cmd: 'org.companies.registrations.update' })
  async update(@Payload() dto: UpdateCompanyRegistrationDto): Promise<SuccessResponseDto> {
    const { id, ...payload } = dto;
    this.logger.log(`companies.registrations.update — id: ${id}`);
    // No site trades under a company's registration
    return this.service.updateRegistration(id, payload, false);
  }

  // Activates or retires a tax registration
  @MessagePattern({ cmd: 'org.companies.registrations.setActive' })
  async setActive(@Payload() data: { id: string; isActive: boolean }): Promise<SuccessResponseDto> {
    this.logger.log(`companies.registrations.setActive — id: ${data.id}, isActive: ${data.isActive}`);
    return this.service.setRegistrationActive(data.id, data.isActive);
  }

  // Returns the paginated tax registrations of a company
  @MessagePattern({ cmd: 'org.companies.registrations.table' })
  async table(
    @Payload() data: { companyId: string } & TableState,
  ): Promise<{ result: PartyTaxRegistrationDto[]; count: number }> {
    const { companyId, ...state } = data;
    this.logger.log(`companies.registrations.table — companyId: ${companyId}`);
    return this.service.findRegistrationsForTable(companyId, state);
  }

  // Deletes a tax registration by ID
  @MessagePattern({ cmd: 'org.companies.registrations.delete' })
  async delete(@Payload() data: { id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`companies.registrations.delete — id: ${data.id}`);
    return this.service.deleteRegistration(data.id);
  }
}
