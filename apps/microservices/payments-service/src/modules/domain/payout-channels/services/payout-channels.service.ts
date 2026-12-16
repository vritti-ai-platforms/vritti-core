import { Injectable, Logger } from '@nestjs/common';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { PayoutChannelsDomainRepository } from '../repositories/payout-channels.repository';

export interface PayoutChannelSwitch {
  payoutChannelBankAccountId: string;
  bankAccountId: string;
  payoutAccountId: string;
}

@Injectable()
export class PayoutChannelsDomainService {
  private readonly logger = new Logger(PayoutChannelsDomainService.name);

  constructor(private readonly channelRepository: PayoutChannelsDomainRepository) {}

  // Switches one payout account of a channel's bank account on or off
  async switchAccount(target: PayoutChannelSwitch, switchedOn: boolean): Promise<SuccessResponseDto> {
    if (switchedOn) {
      await this.channelRepository.switchOn(target);
    } else {
      await this.channelRepository.switchOff(target.payoutChannelBankAccountId, target.payoutAccountId);
    }

    this.logger.log(
      `Switched payout account ${target.payoutAccountId} ${switchedOn ? 'on' : 'off'} for ${target.payoutChannelBankAccountId}`,
    );
    return { success: true, message: `Payout account switched ${switchedOn ? 'on' : 'off'}.` };
  }

  // Switches off every payout account of a channel, before it moves to another bank account
  async switchOffAll(payoutChannelBankAccountId: string): Promise<void> {
    await this.channelRepository.switchOffAll(payoutChannelBankAccountId);
  }
}
