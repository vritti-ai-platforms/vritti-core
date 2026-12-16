import { CreatePayoutChannelDto } from '@domain/party-bank-accounts/dto/request/create-payout-channel.dto';
import { DeletePayoutChannelsByScopeDto } from '@domain/party-bank-accounts/dto/request/delete-payout-channels-by-scope.dto';
import { SwitchPayoutChannelAccountDto } from '@domain/party-bank-accounts/dto/request/switch-payout-channel-account.dto';
import { UpdatePayoutChannelDto } from '@domain/party-bank-accounts/dto/request/update-payout-channel.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { RpcNatsHeaders } from '@vritti/platform/tenancy/nats';
import type { PayoutChannelDto } from './dto/entity/payout-channel.dto';
import { LegalEntityPayoutChannelsService } from './services/legal-entity-payout-channels.service';

@Controller()
export class LegalEntityPayoutChannelsController {
  private readonly logger = new Logger(LegalEntityPayoutChannelsController.name);

  constructor(private readonly service: LegalEntityPayoutChannelsService) {}

  // Gives a scope of a legal entity a bank account to pay out to
  @MessagePattern({ cmd: 'org.legalEntityParties.payoutChannels.create' })
  create(
    @Payload() dto: CreatePayoutChannelDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<CreateResponseDto<PayoutChannelDto>> {
    this.logger.log(`legalEntityParties.payoutChannels.create — bankAccountId: ${dto.bankAccountId}`);
    return this.service.create(dto, headers);
  }

  // Moves a payout channel to another bank account of its legal entity
  @MessagePattern({ cmd: 'org.legalEntityParties.payoutChannels.update' })
  update(@Payload() dto: UpdatePayoutChannelDto, @RpcNatsHeaders() headers: NatsHeaders): Promise<SuccessResponseDto> {
    this.logger.log(`legalEntityParties.payoutChannels.update — id: ${dto.id}`);
    return this.service.update(dto, headers);
  }

  // Switches one of the channel's bank account's payout accounts on or off
  @MessagePattern({ cmd: 'org.legalEntityParties.payoutChannels.switchAccount' })
  switchAccount(
    @Payload() dto: SwitchPayoutChannelAccountDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SuccessResponseDto> {
    this.logger.log(
      `legalEntityParties.payoutChannels.switchAccount — id: ${dto.id}, payoutAccount: ${dto.payoutAccountId}, on: ${dto.switchedOn}`,
    );
    return this.service.switchAccount(dto, headers);
  }

  // Lists a legal entity's payout channels
  @MessagePattern({ cmd: 'org.legalEntityParties.payoutChannels.list' })
  list(
    @Payload() data: { legalEntityId: string },
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<PayoutChannelDto[]> {
    this.logger.log(`legalEntityParties.payoutChannels.list — legalEntityId: ${data.legalEntityId}`);
    return this.service.list(data.legalEntityId, headers);
  }

  // Removes a payout channel and its hold on the bank account
  @MessagePattern({ cmd: 'org.legalEntityParties.payoutChannels.delete' })
  delete(@Payload() data: { id: string }, @RpcNatsHeaders() headers: NatsHeaders): Promise<SuccessResponseDto> {
    this.logger.log(`legalEntityParties.payoutChannels.delete — id: ${data.id}`);
    return this.service.delete(data.id, headers);
  }

  // Removes the payout channels of a site or app core has deleted
  @MessagePattern({ cmd: 'org.legalEntityParties.payoutChannels.deleteByScope' })
  deleteByScope(
    @Payload() dto: DeletePayoutChannelsByScopeDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`legalEntityParties.payoutChannels.deleteByScope — site: ${dto.siteId}, app: ${dto.appId}`);
    return this.service.deleteByScope(dto, headers);
  }
}
