import type { PartySocialProfileDto } from '@domain/party-social-profiles/dto/entity/party-social-profile.dto';
import { SocialProfileInputDto } from '@domain/party-social-profiles/dto/request/social-profile-input.dto';
import { UpdateSocialProfileDto } from '@domain/party-social-profiles/dto/request/update-social-profile.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { RpcNatsHeaders } from '@vritti/platform/tenancy/nats';
import { LeProfileSocialProfilesService } from './services/profile-social-profiles.service';

@Controller()
export class LeProfileSocialProfilesController {
  private readonly logger = new Logger(LeProfileSocialProfilesController.name);

  constructor(private readonly service: LeProfileSocialProfilesService) {}

  // Creates a social profile for the legal entity's party
  @MessagePattern({ cmd: 'le.profile.socialProfiles.create' })
  create(
    @Payload() dto: SocialProfileInputDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<CreateResponseDto<PartySocialProfileDto>> {
    this.logger.log(`profile.socialProfiles.create — legalEntityId: ${headers.legalEntityId}`);
    return this.service.create(headers.legalEntityId, dto);
  }

  // Updates a social profile of the legal entity's party
  @MessagePattern({ cmd: 'le.profile.socialProfiles.update' })
  update(@Payload() dto: UpdateSocialProfileDto, @RpcNatsHeaders() headers: NatsHeaders): Promise<SuccessResponseDto> {
    const { id, ...payload } = dto;
    this.logger.log(`profile.socialProfiles.update — id: ${id}`);
    return this.service.update(headers.legalEntityId, id, payload);
  }

  // Returns the paginated social profiles of the legal entity's party
  @MessagePattern({ cmd: 'le.profile.socialProfiles.table' })
  table(
    @Payload() state: TableState,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<{ result: PartySocialProfileDto[]; count: number }> {
    this.logger.log(`profile.socialProfiles.table — legalEntityId: ${headers.legalEntityId}`);
    return this.service.findForTable(headers.legalEntityId, state);
  }

  // Deletes a social profile of the legal entity's party
  @MessagePattern({ cmd: 'le.profile.socialProfiles.delete' })
  delete(@Payload() data: { id: string }, @RpcNatsHeaders() headers: NatsHeaders): Promise<SuccessResponseDto> {
    this.logger.log(`profile.socialProfiles.delete — id: ${data.id}`);
    return this.service.delete(headers.legalEntityId, data.id);
  }
}
