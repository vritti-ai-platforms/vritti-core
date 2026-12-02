import type { PartyRelationshipDto } from '@domain/party-relationships/dto/entity/party-relationship.dto';
import { AddCompanyContactDto } from '@domain/party-relationships/dto/request/add-company-contact.dto';
import { UpdateCompanyContactDto } from '@domain/party-relationships/dto/request/update-company-contact.dto';
import { PartyRelationshipsDomainService } from '@domain/party-relationships/services/party-relationships.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

@Controller()
export class CompanyContactsController {
  private readonly logger = new Logger(CompanyContactsController.name);

  constructor(private readonly service: PartyRelationshipsDomainService) {}

  // Links a person to a company
  @MessagePattern({ cmd: 'org.companies.contacts.add' })
  async add(@Payload() dto: AddCompanyContactDto): Promise<CreateResponseDto<PartyRelationshipDto>> {
    const { companyId, ...payload } = dto;
    this.logger.log(`companies.contacts.add — companyId: ${companyId}, childPartyId: ${payload.childPartyId}`);
    return this.service.addRelationship(companyId, payload);
  }

  // Updates a company-person relationship (job title, primary flag, contact functions)
  @MessagePattern({ cmd: 'org.companies.contacts.update' })
  async update(@Payload() dto: UpdateCompanyContactDto): Promise<SuccessResponseDto> {
    const { id, ...payload } = dto;
    this.logger.log(`companies.contacts.update — id: ${id}`);
    return this.service.updateRelationship(id, payload);
  }

  // Returns the paginated people (person relationships) of a company
  @MessagePattern({ cmd: 'org.companies.contacts.table' })
  async table(
    @Payload() data: { companyId: string } & TableState,
  ): Promise<{ result: PartyRelationshipDto[]; count: number }> {
    const { companyId, ...state } = data;
    this.logger.log(`companies.contacts.table — companyId: ${companyId}`);
    return this.service.findRelationshipsForTable(companyId, state);
  }

  // Removes a company-person relationship
  @MessagePattern({ cmd: 'org.companies.contacts.remove' })
  async remove(@Payload() data: { id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`companies.contacts.remove — id: ${data.id}`);
    return this.service.removeRelationship(data.id);
  }
}
