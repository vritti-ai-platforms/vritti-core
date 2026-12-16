import { PayoutAccountsDomainService } from '@domain/payout-accounts/services/payout-accounts.service';
import type { PayableGatewayDto } from '@domain/payout-channel-bank-accounts/dto/entity/payable-gateway.dto';
import type { PayoutChannelRowDto } from '@domain/payout-channel-bank-accounts/dto/entity/payout-channel-row.dto';
import type { ChangePayoutChannelBankAccountDto } from '@domain/payout-channel-bank-accounts/dto/request/change-payout-channel-bank-account.dto';
import type { CreatePayoutChannelDto } from '@domain/payout-channel-bank-accounts/dto/request/create-payout-channel.dto';
import type { DeletePayoutChannelsByScopeDto } from '@domain/payout-channel-bank-accounts/dto/request/delete-payout-channels-by-scope.dto';
import type { PayoutChannelPaymentContextDto } from '@domain/payout-channel-bank-accounts/dto/request/find-payable-gateways.dto';
import type { DeletedPayoutChannelsResponseDto } from '@domain/payout-channel-bank-accounts/dto/response/deleted-payout-channels-response.dto';
import { PayoutChannelBankAccountsDomainService } from '@domain/payout-channel-bank-accounts/services/payout-channel-bank-accounts.service';
import type { SwitchPayoutChannelAccountDto } from '@domain/payout-channels/dto/request/switch-payout-channel-account.dto';
import { PayoutChannelsDomainService } from '@domain/payout-channels/services/payout-channels.service';
import { Injectable } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';

@Injectable()
export class PayoutChannelsRootService {
  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly channelBankAccountService: PayoutChannelBankAccountsDomainService,
    private readonly channelService: PayoutChannelsDomainService,
    private readonly payoutAccountService: PayoutAccountsDomainService,
  ) {}

  // Gives a scope of a legal entity a bank account to pay out into
  async create(dto: CreatePayoutChannelDto): Promise<PayoutChannelRowDto> {
    return this.channelBankAccountService.create(
      {
        legalEntityId: dto.legalEntityId,
        siteId: dto.siteId ?? null,
        appId: dto.appId ?? null,
        channel: dto.channel ?? null,
      },
      dto.bankAccountId,
    );
  }

  // Moves a channel to another bank account of the same legal entity, its payout accounts switched off with it
  async changeBankAccount(dto: ChangePayoutChannelBankAccountDto): Promise<SuccessResponseDto> {
    const existing = await this.channelBankAccountService.requireById(dto.id);
    if (dto.legalEntityId !== existing.legalEntityId) {
      throw new BadRequestException({
        label: 'Invalid Bank Account',
        detail: 'A payout can only use bank accounts of its own legal entity.',
        errors: [{ field: 'bankAccountId', message: 'Belongs to another legal entity' }],
      });
    }
    return this.database.runInTransaction(async () => {
      await this.channelService.switchOffAll(existing.id);
      return this.channelBankAccountService.changeBankAccount(existing, dto.bankAccountId);
    });
  }

  // Switches one of the channel's bank account's payout accounts on or off
  async switchAccount(dto: SwitchPayoutChannelAccountDto): Promise<SuccessResponseDto> {
    const existing = await this.channelBankAccountService.requireById(dto.id);
    if (dto.switchedOn) {
      const account = await this.payoutAccountService.requireById(dto.payoutAccountId);
      if (account.bankAccountId !== existing.bankAccountId) {
        throw new BadRequestException({
          label: 'Invalid Payout Account',
          detail: "Only payout accounts of this payout's bank account can be switched on.",
          errors: [{ field: 'payoutAccountId', message: 'Belongs to another bank account' }],
        });
      }
    }
    return this.channelService.switchAccount(
      {
        payoutChannelBankAccountId: existing.id,
        bankAccountId: existing.bankAccountId,
        payoutAccountId: dto.payoutAccountId,
      },
      dto.switchedOn,
    );
  }

  // Returns one channel with its switched-on payout accounts
  async findById(id: string): Promise<PayoutChannelRowDto> {
    return this.channelBankAccountService.findById(id);
  }

  // Lists a legal entity's payout channels, its sites' included, oldest first
  async list(legalEntityId: string): Promise<PayoutChannelRowDto[]> {
    return this.channelBankAccountService.findByLegalEntity(legalEntityId);
  }

  // Lists the gateways each payment context can be paid through, in the order the contexts were sent
  async findPayableGateways(contexts: PayoutChannelPaymentContextDto[]): Promise<PayableGatewayDto[][]> {
    const gateways: PayableGatewayDto[][] = [];
    for (const context of contexts) {
      gateways.push(await this.channelBankAccountService.findPayableGateways(context));
    }
    return gateways;
  }

  // Removes a payout channel after the one guard read
  async delete(id: string): Promise<SuccessResponseDto> {
    const existing = await this.channelBankAccountService.requireById(id);
    return this.channelBankAccountService.delete(existing);
  }

  // Removes every channel narrowed to a deleted site or app, which must be named alone
  async deleteByScope(dto: DeletePayoutChannelsByScopeDto): Promise<DeletedPayoutChannelsResponseDto> {
    if (Boolean(dto.siteId) === Boolean(dto.appId)) {
      throw new BadRequestException({
        label: 'Invalid Scope',
        detail: 'Name either the site or the app whose payouts are removed, not both.',
        errors: [{ field: dto.siteId ? 'appId' : 'siteId', message: 'Send exactly one' }],
      });
    }
    return this.channelBankAccountService.deleteByScope(dto);
  }
}
