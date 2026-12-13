import type { CompanyDto } from '@domain/parties/dto/entity/company.dto';
import type { CompanyCountsDto } from '@domain/parties/dto/entity/company-counts.dto';
import { UpdateCompanyFieldsDto } from '@domain/parties/dto/request/update-company-fields.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { RpcNatsHeaders } from '@vritti/platform/tenancy/nats';
import { LeProfileService } from './services/profile.service';

@Controller()
export class LeProfileController {
  private readonly logger = new Logger(LeProfileController.name);

  constructor(private readonly service: LeProfileService) {}

  // Updates the legal entity's business details, upserting its primary address when address fields are supplied
  @MessagePattern({ cmd: 'le.profile.update' })
  update(@Payload() dto: UpdateCompanyFieldsDto, @RpcNatsHeaders() headers: NatsHeaders): Promise<SuccessResponseDto> {
    this.logger.log(`profile.update — legalEntityId: ${headers.legalEntityId}`);
    return this.service.update(headers.legalEntityId, dto);
  }

  // Returns the legal entity's business details
  @MessagePattern({ cmd: 'le.profile.find' })
  find(@RpcNatsHeaders() headers: NatsHeaders): Promise<CompanyDto> {
    this.logger.log(`profile.find — legalEntityId: ${headers.legalEntityId}`);
    return this.service.find(headers.legalEntityId);
  }

  // Counts the rows each tab of the legal entity's profile lists
  @MessagePattern({ cmd: 'le.profile.findCounts' })
  findCounts(@RpcNatsHeaders() headers: NatsHeaders): Promise<CompanyCountsDto> {
    this.logger.log(`profile.findCounts — legalEntityId: ${headers.legalEntityId}`);
    return this.service.findCounts(headers.legalEntityId);
  }
}
