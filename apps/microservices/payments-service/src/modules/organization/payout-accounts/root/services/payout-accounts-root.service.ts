import { looksUpPayoutAccount } from '@domain/gateway-configs/gateway-credential-fields';
import { GatewayConfigsDomainService } from '@domain/gateway-configs/services/gateway-configs.service';
import type { PayoutAccountRowDto } from '@domain/payout-accounts/dto/entity/payout-account-row.dto';
import type { CreatePayoutAccountDto } from '@domain/payout-accounts/dto/request/create-payout-account.dto';
import type { FindPayoutAccountConflictsDto } from '@domain/payout-accounts/dto/request/find-payout-account-conflicts.dto';
import type { UpdatePayoutAccountDto } from '@domain/payout-accounts/dto/request/update-payout-account.dto';
import type { PayoutAccountConflictsResponseDto } from '@domain/payout-accounts/dto/response/payout-account-conflicts-response.dto';
import type { PayoutAccountsPageResponseDto } from '@domain/payout-accounts/dto/response/payout-accounts-page-response.dto';
import { PayoutAccountsDomainService } from '@domain/payout-accounts/services/payout-accounts.service';
import { Injectable } from '@nestjs/common';
import type { TablePageRequest } from '@vritti/api-sdk/data-table';
import { BadRequestException, NotFoundException } from '@vritti/api-sdk/exceptions';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type PaymentGatewayConfig, PaymentGatewayConfigKindValues } from '@/db/schema';
import { GatewaysService } from '@/modules/internal/gateways/root/services/gateways.service';

@Injectable()
export class PayoutAccountsRootService {
  constructor(
    private readonly payoutAccountService: PayoutAccountsDomainService,
    private readonly gatewayConfigService: GatewayConfigsDomainService,
    private readonly gateways: GatewaysService,
  ) {}

  // Adds a payout account to a bank account after checking its gateway and classifying the account at it
  async create(dto: CreatePayoutAccountDto): Promise<PayoutAccountRowDto> {
    const config = await this.requireGatewayConfig(dto.paymentGatewayConfigId);
    const isMainAccount = await this.checkAccount(config, dto.gatewayAccountId);
    return this.payoutAccountService.create(
      dto.legalEntityId,
      {
        bankAccountId: dto.bankAccountId,
        paymentGatewayConfigId: dto.paymentGatewayConfigId,
        gatewayCode: config.gatewayCode,
        gatewayAccountId: dto.gatewayAccountId,
      },
      isMainAccount,
    );
  }

  // Changes the gateway account id, classifying a new one again against the gateway's main account
  async update(dto: UpdatePayoutAccountDto): Promise<SuccessResponseDto> {
    const existing = await this.payoutAccountService.requireById(dto.id);
    let isMainAccount: boolean | undefined;
    if (dto.gatewayAccountId !== undefined && dto.gatewayAccountId !== existing.gatewayAccountId) {
      const config = await this.gatewayConfigService.requireById(existing.paymentGatewayConfigId);
      isMainAccount = await this.checkAccount(config, dto.gatewayAccountId);
    }
    return this.payoutAccountService.update(existing, dto.gatewayAccountId, isMainAccount);
  }

  // Returns one payout account with its gateway and payout channel count
  async findById(id: string): Promise<PayoutAccountRowDto> {
    return this.payoutAccountService.findById(id);
  }

  // Returns one page of a bank account's payout accounts for the data table
  async table(bankAccountId: string, page: TablePageRequest): Promise<PayoutAccountsPageResponseDto> {
    return this.payoutAccountService.findForTable(bankAccountId, page);
  }

  // Lists every payout account of a legal entity, oldest first
  async list(legalEntityId: string): Promise<PayoutAccountRowDto[]> {
    return this.payoutAccountService.findByLegalEntity(legalEntityId);
  }

  // Reports what a new or changed payout account would collide with, by its config's gateway code
  async findConflicts(dto: FindPayoutAccountConflictsDto): Promise<PayoutAccountConflictsResponseDto> {
    const config = await this.requireGatewayConfig(dto.paymentGatewayConfigId);
    return this.payoutAccountService.findConflicts(
      {
        bankAccountId: dto.bankAccountId,
        paymentGatewayConfigId: dto.paymentGatewayConfigId,
        gatewayCode: config.gatewayCode,
        gatewayAccountId: dto.gatewayAccountId,
      },
      dto.excludeId,
    );
  }

  // Removes a payout account no payout channel has switched on
  async delete(id: string): Promise<SuccessResponseDto> {
    const existing = await this.payoutAccountService.requireById(id);
    return this.payoutAccountService.delete(existing);
  }

  // Classifies the account as main or linked, and has the gateway confirm a linked one it can look up
  private async checkAccount(config: PaymentGatewayConfig, gatewayAccountId: string): Promise<boolean> {
    const isMainAccount = this.classifyAccount(config, gatewayAccountId);
    if (!isMainAccount && looksUpPayoutAccount(config.gatewayCode)) {
      await this.assertLinkedAccount(config, gatewayAccountId);
    }
    return isMainAccount;
  }

  // Decides whether the share stays in the gateway's main account or is transferred to a linked one
  private classifyAccount(config: PaymentGatewayConfig, gatewayAccountId: string): boolean {
    const isMainAccount = gatewayAccountId === config.gatewayAccountId;

    if (!isMainAccount && !this.gateways.supportsSplit(config.gatewayCode)) {
      throw new BadRequestException({
        label: 'Split Not Supported',
        detail: `${config.gatewayCode} cannot split payments, so it only pays into its main account ${config.gatewayAccountId}.`,
        errors: [{ field: 'gatewayAccountId', message: `Must be ${config.gatewayAccountId}` }],
      });
    }
    if (isMainAccount && config.kind === PaymentGatewayConfigKindValues.PLATFORM) {
      throw new BadRequestException({
        label: "Vritti's Main Account",
        detail:
          "This is Vritti's own account, so payments would stay with Vritti. Enter the linked account (acc_…) created for this legal entity under Vritti's Route.",
        errors: [{ field: 'gatewayAccountId', message: "Enter the legal entity's linked account" }],
      });
    }
    return isMainAccount;
  }

  // Refuses a linked account the gateway does not know under the config's keys, has suspended or holds back
  private async assertLinkedAccount(config: PaymentGatewayConfig, gatewayAccountId: string): Promise<void> {
    const { credentials } = this.gatewayConfigService.decryptCredentials(config);
    const account = await this.gateways.lookupAccount(config.gatewayCode, credentials, gatewayAccountId);
    const gateway = config.gatewayCode;
    if (!account) {
      throw new BadRequestException({
        label: 'Linked Account Not Found',
        detail: `${gateway} has no linked account ${gatewayAccountId} under this gateway's keys. Check the id in the ${gateway} dashboard.`,
        errors: [{ field: 'gatewayAccountId', message: `Not found at ${gateway}` }],
      });
    }
    if (account.status === 'SUSPENDED') {
      throw new BadRequestException({
        label: 'Linked Account Suspended',
        detail: `${gateway} has suspended or blocked ${gatewayAccountId}, so payments cannot be split to it.`,
        errors: [{ field: 'gatewayAccountId', message: `Suspended at ${gateway}` }],
      });
    }
    if (account.status === 'ACTION_REQUIRED') {
      throw new BadRequestException({
        label: 'Linked Account Needs Action',
        detail: `${gateway} cannot pay ${gatewayAccountId} until its details are fixed, for example bank details that failed validation. Fix it in the ${gateway} dashboard, then save again.`,
        errors: [{ field: 'gatewayAccountId', message: `Needs action at ${gateway}` }],
      });
    }
  }

  // Loads the gateway as a field error, since an unknown one is a bad reference rather than a missing page
  private async requireGatewayConfig(configId: string): Promise<PaymentGatewayConfig> {
    try {
      return await this.gatewayConfigService.requireById(configId);
    } catch (error: unknown) {
      if (!(error instanceof NotFoundException)) throw error;
      throw new BadRequestException({
        label: 'Invalid Payment Gateway',
        detail: 'The payment gateway does not exist or is not available to this organization.',
        errors: [{ field: 'paymentGatewayConfigId', message: 'Unknown payment gateway' }],
      });
    }
  }
}
