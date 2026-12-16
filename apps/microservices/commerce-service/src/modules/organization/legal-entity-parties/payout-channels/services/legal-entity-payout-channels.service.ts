import type { LegalEntityBankAccountDto } from '@domain/party-bank-accounts/dto/entity/legal-entity-bank-account.dto';
import type { CreatePayoutChannelDto } from '@domain/party-bank-accounts/dto/request/create-payout-channel.dto';
import type { DeletePayoutChannelsByScopeDto } from '@domain/party-bank-accounts/dto/request/delete-payout-channels-by-scope.dto';
import type { SwitchPayoutChannelAccountDto } from '@domain/party-bank-accounts/dto/request/switch-payout-channel-account.dto';
import type { UpdatePayoutChannelDto } from '@domain/party-bank-accounts/dto/request/update-payout-channel.dto';
import { PartyBankAccountsDomainService } from '@domain/party-bank-accounts/services/party-bank-accounts.service';
import { Injectable, Logger } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { NotFoundException } from '@vritti/api-sdk/exceptions';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import type { PayoutChannelRowDto } from '@/common/clients/payments.types';
import { PaymentsClientService } from '@/common/clients/payments-client.service';
import { PartyBankAccountHolderTypeValues } from '@/db/schema';
import { PayoutChannelDto } from '../dto/entity/payout-channel.dto';

@Injectable()
export class LegalEntityPayoutChannelsService {
  private readonly logger = new Logger(LegalEntityPayoutChannelsService.name);

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly bankAccountsService: PartyBankAccountsDomainService,
    private readonly payments: PaymentsClientService,
  ) {}

  // Gives a scope a bank account to pay out to in payments, then holds the bank account for it
  async create(dto: CreatePayoutChannelDto, headers: NatsHeaders): Promise<CreateResponseDto<PayoutChannelDto>> {
    const bank = await this.bankAccountsService.findLegalEntityAccountForPayout(dto.bankAccountId);

    this.logger.log(`payments.payoutChannels.create — bankAccount: ${bank.id}`);
    const row = await this.payments.send<PayoutChannelRowDto>('payments.payoutChannels.create', headers, {
      bankAccountId: dto.bankAccountId,
      legalEntityId: bank.legalEntityId,
      ...(dto.siteId ? { siteId: dto.siteId } : {}),
      ...(dto.appId ? { appId: dto.appId } : {}),
      ...(dto.channel ? { channel: dto.channel } : {}),
    });
    try {
      await this.holdFor(row.id, bank);
    } catch (error: unknown) {
      // No transaction spans the two services, so the payout channel that could not be held is taken back
      this.logger.warn(`Payout channel ${row.id} could not hold bank account ${bank.id} — removing it`);
      await this.payments.send('payments.payoutChannels.delete', headers, { id: row.id }).catch(() => {
        this.logger.error(`Payout channel ${row.id} could not be removed after its hold on ${bank.id} failed`);
      });
      throw error;
    }
    return { success: true, message: 'Bank account added successfully.', data: PayoutChannelDto.from(row, bank) };
  }

  // Moves a payout channel to another bank account of the same legal entity, moving its hold with it
  async update(dto: UpdatePayoutChannelDto, headers: NatsHeaders): Promise<SuccessResponseDto> {
    const bank = await this.bankAccountsService.findLegalEntityAccountForPayout(dto.bankAccountId);

    this.logger.log(`payments.payoutChannels.changeBankAccount — id: ${dto.id}`);
    // The hold moves in a transaction, so a refusal by payments leaves it on the bank account it was on
    return this.database.runInTransaction(async () => {
      await this.holdFor(dto.id, bank);
      return this.payments.send<SuccessResponseDto>('payments.payoutChannels.changeBankAccount', headers, {
        id: dto.id,
        bankAccountId: bank.id,
        legalEntityId: bank.legalEntityId,
      });
    });
  }

  // Switches one of the channel's bank account's payout accounts on or off
  switchAccount(dto: SwitchPayoutChannelAccountDto, headers: NatsHeaders): Promise<SuccessResponseDto> {
    return this.payments.send<SuccessResponseDto>('payments.payoutChannels.switchAccount', headers, {
      id: dto.id,
      payoutAccountId: dto.payoutAccountId,
      switchedOn: dto.switchedOn,
    });
  }

  // Lists a legal entity's payout channels, each with its bank account
  async list(legalEntityId: string, headers: NatsHeaders): Promise<PayoutChannelDto[]> {
    const rows = await this.payments.send<PayoutChannelRowDto[]>('payments.payoutChannels.list', headers, {
      legalEntityId,
    });
    if (rows.length === 0) return [];
    const ids = [...new Set(rows.map((row) => row.bankAccountId))];
    const accounts = await this.bankAccountsService.findLegalEntityAccountsByIds(ids);
    const banks = new Map<string, LegalEntityBankAccountDto>(accounts.map((account) => [account.id, account]));
    return rows.map((row) => {
      const bank = banks.get(row.bankAccountId);
      if (!bank) throw new NotFoundException(`Bank account ${row.bankAccountId} is not in commerce yet.`);
      return PayoutChannelDto.from(row, bank);
    });
  }

  // Removes a payout channel in payments and its hold on the bank account, the hold kept when payments refuses
  async delete(id: string, headers: NatsHeaders): Promise<SuccessResponseDto> {
    this.logger.log(`payments.payoutChannels.delete — id: ${id}`);
    return this.database.runInTransaction(async () => {
      await this.bankAccountsService.releaseHold(PartyBankAccountHolderTypeValues.PAYOUT_CHANNEL, id);
      return this.payments.send<SuccessResponseDto>('payments.payoutChannels.delete', headers, { id });
    });
  }

  // Removes the payout channels of a site or app core has deleted, then the holds they left on bank accounts
  async deleteByScope(dto: DeletePayoutChannelsByScopeDto, headers: NatsHeaders): Promise<SuccessResponseDto> {
    const { ids } = await this.payments.send<{ ids: string[] }>('payments.payoutChannels.deleteByScope', headers, {
      ...(dto.siteId ? { siteId: dto.siteId } : {}),
      ...(dto.appId ? { appId: dto.appId } : {}),
    });
    for (const id of ids) {
      await this.bankAccountsService.releaseHold(PartyBankAccountHolderTypeValues.PAYOUT_CHANNEL, id);
    }
    this.logger.log(
      `Removed ${ids.length} payout channel(s) of ${dto.siteId ? 'site' : 'app'} ${dto.siteId ?? dto.appId}`,
    );
    return { success: true, message: `${pluralize('payout channel', ids.length, true)} removed.` };
  }

  // Holds the bank account for a payout channel, moving the hold there when the channel held another
  private holdFor(payoutChannelId: string, bank: LegalEntityBankAccountDto): Promise<SuccessResponseDto> {
    return this.bankAccountsService.placeHold({
      holderType: PartyBankAccountHolderTypeValues.PAYOUT_CHANNEL,
      holderId: payoutChannelId,
      bankAccountId: bank.id,
      legalEntityId: bank.legalEntityId,
    });
  }
}
