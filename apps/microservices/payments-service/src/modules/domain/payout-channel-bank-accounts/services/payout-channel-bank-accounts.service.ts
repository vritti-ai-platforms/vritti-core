import {
  PaymentGatewayConfigStatusValues,
  paymentGatewayConfigStatus,
} from '@domain/gateway-configs/payment-gateway-config-status';
import { Injectable, Logger } from '@nestjs/common';
import { ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { PayoutChannelBankAccount } from '@/db/schema';
import type { PayableGatewayDto } from '../dto/entity/payable-gateway.dto';
import { PayoutChannelRowDto } from '../dto/entity/payout-channel-row.dto';
import type { DeletedPayoutChannelsResponseDto } from '../dto/response/deleted-payout-channels-response.dto';
import {
  PayoutChannelBankAccountsDomainRepository,
  type PayoutChannelDetail,
  type PayoutChannelPaymentContext,
  type PayoutChannelScope,
  type SwitchedOnPayoutAccount,
} from '../repositories/payout-channel-bank-accounts.repository';

const SPECIFICITY = { app: 8, site: 4, channel: 2 } as const;

@Injectable()
export class PayoutChannelBankAccountsDomainService {
  private readonly logger = new Logger(PayoutChannelBankAccountsDomainService.name);

  constructor(private readonly channelBankAccountRepository: PayoutChannelBankAccountsDomainRepository) {}

  // Gives a scope a bank account; its payout accounts start switched off until the user turns them on
  async create(scope: PayoutChannelScope, bankAccountId: string): Promise<PayoutChannelRowDto> {
    const { scopeTaken } = await this.channelBankAccountRepository.findConflicts(scope);
    if (scopeTaken) {
      throw new ConflictException({
        label: 'Payout Exists',
        detail: 'This scope already has a bank account. Change that payout instead.',
        errors: [{ field: 'bankAccountId', message: 'Scope already has a bank account' }],
      });
    }

    const created = await this.channelBankAccountRepository.create({ bankAccountId, ...scope });
    const row = await this.requireById(created.id);

    this.logger.log(`Created payout channel ${row.id} on bank account ${bankAccountId}`);
    return PayoutChannelRowDto.from(row);
  }

  // Moves the guarded channel to another bank account, inside the transaction that switched its payout accounts off
  async changeBankAccount(existing: PayoutChannelDetail, bankAccountId: string): Promise<SuccessResponseDto> {
    await this.channelBankAccountRepository.update(existing.id, { bankAccountId });

    this.logger.log(`Moved payout channel ${existing.id} to bank account ${bankAccountId}`);
    return { success: true, message: 'Bank account changed successfully.' };
  }

  // Returns one channel with its switched-on payout accounts
  async findById(id: string): Promise<PayoutChannelRowDto> {
    return PayoutChannelRowDto.from(await this.requireById(id));
  }

  // Loads the one row a write guards on; RLS hides other organizations' rows, so a miss is a 404
  async requireById(id: string): Promise<PayoutChannelDetail> {
    const row = await this.channelBankAccountRepository.findDetailById(id);
    if (!row) throw new NotFoundException('Payout not found.');
    return row;
  }

  // Lists every channel of a legal entity, its sites' included, oldest first
  async findByLegalEntity(legalEntityId: string): Promise<PayoutChannelRowDto[]> {
    const rows = await this.channelBankAccountRepository.findByLegalEntity(legalEntityId);
    return rows.map((row) => PayoutChannelRowDto.from(row));
  }

  // Resolves the payout account of the most specific channel for the gateway the shopper picked
  async resolve(
    context: PayoutChannelPaymentContext,
    gatewayCode: string,
  ): Promise<SwitchedOnPayoutAccount | undefined> {
    const channel = mostSpecific(await this.channelBankAccountRepository.findMatching(context));
    if (!channel) return undefined;
    const [account] = await this.channelBankAccountRepository.findSwitchedOnAccounts(channel.id, gatewayCode);
    return account;
  }

  // Lists the gateways a payment can be taken through: the ACTIVE ones switched on for the most specific channel
  async findPayableGateways(context: PayoutChannelPaymentContext): Promise<PayableGatewayDto[]> {
    const channel = mostSpecific(await this.channelBankAccountRepository.findMatching(context));
    if (!channel) return [];
    const accounts = await this.channelBankAccountRepository.findSwitchedOnAccounts(channel.id);
    return accounts
      .filter((account) => paymentGatewayConfigStatus(account.config) === PaymentGatewayConfigStatusValues.ACTIVE)
      .map((account) => ({
        gatewayCode: account.gatewayCode,
        paymentGatewayConfigId: account.paymentGatewayConfigId,
        logoUrl: account.config.logoLightUrl ?? null,
      }));
  }

  // Removes the guarded channel; payments it covered fall back to the next wider scope, or stop
  async delete(existing: PayoutChannelDetail): Promise<SuccessResponseDto> {
    await this.channelBankAccountRepository.delete(existing.id);

    this.logger.log(`Deleted payout channel ${existing.id}`);
    return { success: true, message: 'Bank account removed successfully.' };
  }

  // Removes every channel narrowed to a deleted site or app and answers their ids
  async deleteByScope(scope: { siteId?: string; appId?: string }): Promise<DeletedPayoutChannelsResponseDto> {
    const ids = await this.channelBankAccountRepository.deleteByScope(scope);

    this.logger.log(`Deleted ${ids.length} payout channel(s) of ${scope.siteId ? 'site' : 'app'} scope`);
    return { ids };
  }
}

// Picks the channel narrowed the furthest; one channel per scope, so two never score the same
function mostSpecific(channels: PayoutChannelBankAccount[]): PayoutChannelBankAccount | undefined {
  let best: PayoutChannelBankAccount | undefined;
  let bestScore = -1;
  for (const channel of channels) {
    const score =
      (channel.appId ? SPECIFICITY.app : 0) +
      (channel.siteId ? SPECIFICITY.site : 0) +
      (channel.channel ? SPECIFICITY.channel : 0);
    if (score > bestScore) {
      best = channel;
      bestScore = score;
    }
  }
  return best;
}
