import type { PayableGatewayDto } from '@domain/payout-channel-bank-accounts/dto/entity/payable-gateway.dto';
import type { PayoutChannelRowDto } from '@domain/payout-channel-bank-accounts/dto/entity/payout-channel-row.dto';
import { ChangePayoutChannelBankAccountDto } from '@domain/payout-channel-bank-accounts/dto/request/change-payout-channel-bank-account.dto';
import { CreatePayoutChannelDto } from '@domain/payout-channel-bank-accounts/dto/request/create-payout-channel.dto';
import { DeletePayoutChannelsByScopeDto } from '@domain/payout-channel-bank-accounts/dto/request/delete-payout-channels-by-scope.dto';
import { FindPayableGatewaysDto } from '@domain/payout-channel-bank-accounts/dto/request/find-payable-gateways.dto';
import { ListPayoutChannelsDto } from '@domain/payout-channel-bank-accounts/dto/request/list-payout-channels.dto';
import { PayoutChannelIdDto } from '@domain/payout-channel-bank-accounts/dto/request/payout-channel-id.dto';
import type { DeletedPayoutChannelsResponseDto } from '@domain/payout-channel-bank-accounts/dto/response/deleted-payout-channels-response.dto';
import { SwitchPayoutChannelAccountDto } from '@domain/payout-channels/dto/request/switch-payout-channel-account.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { PayoutChannelsRootService } from './services/payout-channels-root.service';

@Controller()
export class PayoutChannelsRootController {
  private readonly logger = new Logger(PayoutChannelsRootController.name);

  constructor(private readonly service: PayoutChannelsRootService) {}

  // Gives a scope of a legal entity a bank account to pay out into
  @MessagePattern({ cmd: 'payments.payoutChannels.create' })
  create(@Payload() dto: CreatePayoutChannelDto): Promise<PayoutChannelRowDto> {
    this.logger.log(`payoutChannels.create — legal entity: ${dto.legalEntityId}, bank account: ${dto.bankAccountId}`);
    return this.service.create(dto);
  }

  // Moves a channel to another bank account of its legal entity
  @MessagePattern({ cmd: 'payments.payoutChannels.changeBankAccount' })
  changeBankAccount(@Payload() dto: ChangePayoutChannelBankAccountDto): Promise<SuccessResponseDto> {
    this.logger.log(`payoutChannels.changeBankAccount — id: ${dto.id}, bank account: ${dto.bankAccountId}`);
    return this.service.changeBankAccount(dto);
  }

  // Switches one payout account of the channel's bank account on or off
  @MessagePattern({ cmd: 'payments.payoutChannels.switchAccount' })
  switchAccount(@Payload() dto: SwitchPayoutChannelAccountDto): Promise<SuccessResponseDto> {
    this.logger.log(`payoutChannels.switchAccount — id: ${dto.id}, account: ${dto.payoutAccountId}`);
    return this.service.switchAccount(dto);
  }

  // Returns one payout channel
  @MessagePattern({ cmd: 'payments.payoutChannels.findById' })
  findById(@Payload() dto: PayoutChannelIdDto): Promise<PayoutChannelRowDto> {
    this.logger.log(`payoutChannels.findById — id: ${dto.id}`);
    return this.service.findById(dto.id);
  }

  // Lists a legal entity's payout channels, oldest first
  @MessagePattern({ cmd: 'payments.payoutChannels.list' })
  list(@Payload() dto: ListPayoutChannelsDto): Promise<PayoutChannelRowDto[]> {
    this.logger.log(`payoutChannels.list — legal entity: ${dto.legalEntityId}`);
    return this.service.list(dto.legalEntityId);
  }

  // Lists the gateways each payment context can be paid through, in the order sent
  @MessagePattern({ cmd: 'payments.payoutChannels.findPayableGateways' })
  findPayableGateways(@Payload() dto: FindPayableGatewaysDto): Promise<PayableGatewayDto[][]> {
    this.logger.log(`payoutChannels.findPayableGateways — contexts: ${dto.contexts.length}`);
    return this.service.findPayableGateways(dto.contexts);
  }

  // Removes a payout channel
  @MessagePattern({ cmd: 'payments.payoutChannels.delete' })
  delete(@Payload() dto: PayoutChannelIdDto): Promise<SuccessResponseDto> {
    this.logger.log(`payoutChannels.delete — id: ${dto.id}`);
    return this.service.delete(dto.id);
  }

  // Removes every payout channel narrowed to a deleted site or app
  @MessagePattern({ cmd: 'payments.payoutChannels.deleteByScope' })
  deleteByScope(@Payload() dto: DeletePayoutChannelsByScopeDto): Promise<DeletedPayoutChannelsResponseDto> {
    this.logger.log('payoutChannels.deleteByScope');
    return this.service.deleteByScope(dto);
  }
}
