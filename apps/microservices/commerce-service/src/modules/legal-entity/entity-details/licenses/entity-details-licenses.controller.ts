import type { PartyLicenseDto } from '@domain/party-licenses/dto/entity/party-license.dto';
import { CreatePartyLicenseDto } from '@domain/party-licenses/dto/request/create-party-license.dto';
import { UpdateCompanyLicenseDto } from '@domain/party-licenses/dto/request/update-company-license.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { RpcNatsHeaders } from '@vritti/platform/tenancy/nats';
import { LeEntityDetailsLicensesService } from './services/entity-details-licenses.service';

@Controller()
export class LeEntityDetailsLicensesController {
  private readonly logger = new Logger(LeEntityDetailsLicensesController.name);

  constructor(private readonly service: LeEntityDetailsLicensesService) {}

  // Creates a license for the legal entity's party
  @MessagePattern({ cmd: 'le.entityDetails.licenses.create' })
  create(
    @Payload() dto: CreatePartyLicenseDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<CreateResponseDto<PartyLicenseDto>> {
    this.logger.log(`entityDetails.licenses.create — legalEntityId: ${headers.legalEntityId}`);
    return this.service.create(headers.legalEntityId, dto);
  }

  // Updates a license of the legal entity's party
  @MessagePattern({ cmd: 'le.entityDetails.licenses.update' })
  update(@Payload() dto: UpdateCompanyLicenseDto, @RpcNatsHeaders() headers: NatsHeaders): Promise<SuccessResponseDto> {
    const { id, ...payload } = dto;
    this.logger.log(`entityDetails.licenses.update — id: ${id}`);
    return this.service.update(headers.legalEntityId, id, payload);
  }

  // Returns the paginated licenses of the legal entity's party
  @MessagePattern({ cmd: 'le.entityDetails.licenses.table' })
  table(
    @Payload() state: TableState,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<{ result: PartyLicenseDto[]; count: number }> {
    this.logger.log(`entityDetails.licenses.table — legalEntityId: ${headers.legalEntityId}`);
    return this.service.findForTable(headers.legalEntityId, state);
  }

  // Deletes a license of the legal entity's party
  @MessagePattern({ cmd: 'le.entityDetails.licenses.delete' })
  delete(@Payload() data: { id: string }, @RpcNatsHeaders() headers: NatsHeaders): Promise<SuccessResponseDto> {
    this.logger.log(`entityDetails.licenses.delete — id: ${data.id}`);
    return this.service.delete(headers.legalEntityId, data.id);
  }
}
