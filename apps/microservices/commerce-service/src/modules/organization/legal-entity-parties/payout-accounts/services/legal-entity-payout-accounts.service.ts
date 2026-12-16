import { PartiesDomainRepository } from '@domain/parties/repositories/parties.repository';
import type { LegalEntityBankAccountDto } from '@domain/party-bank-accounts/dto/entity/legal-entity-bank-account.dto';
import type { CreatePayoutAccountDto } from '@domain/party-bank-accounts/dto/request/create-payout-account.dto';
import type { UpdatePayoutAccountDto } from '@domain/party-bank-accounts/dto/request/update-payout-account.dto';
import { PartyBankAccountsDomainService } from '@domain/party-bank-accounts/services/party-bank-accounts.service';
import { Injectable, Logger } from '@nestjs/common';
import type { TablePageRequest } from '@vritti/api-sdk/data-table';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import type { PayoutAccountConflicts, PayoutAccountRowDto } from '@/common/clients/payments.types';
import { PaymentsClientService } from '@/common/clients/payments-client.service';
import { PartyBankAccountHolderTypeValues } from '@/db/schema';
import { PayoutAccountDto } from '../dto/entity/payout-account.dto';

interface PayoutAccountCandidate {
  bankAccountId: string;
  paymentGatewayConfigId: string;
  gatewayAccountId: string;
  excludeId?: string;
}

@Injectable()
export class LegalEntityPayoutAccountsService {
  private readonly logger = new Logger(LegalEntityPayoutAccountsService.name);

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly bankAccountsService: PartyBankAccountsDomainService,
    private readonly partiesRepository: PartiesDomainRepository,
    private readonly payments: PaymentsClientService,
  ) {}

  // Adds a payout account to a legal entity's bank account in payments, then holds the bank account for it
  async create(dto: CreatePayoutAccountDto, headers: NatsHeaders): Promise<CreateResponseDto<PayoutAccountDto>> {
    const bank = await this.bankAccountsService.findLegalEntityAccountForPayout(dto.bankAccountId);
    await this.assertNoConflicts(dto, headers);

    this.logger.log(`payments.payoutAccounts.create — bankAccount: ${bank.id}`);
    const row = await this.payments.send<PayoutAccountRowDto>('payments.payoutAccounts.create', headers, {
      legalEntityId: bank.legalEntityId,
      bankAccountId: dto.bankAccountId,
      paymentGatewayConfigId: dto.paymentGatewayConfigId,
      gatewayAccountId: dto.gatewayAccountId,
    });
    try {
      await this.bankAccountsService.placeHold({
        holderType: PartyBankAccountHolderTypeValues.PAYOUT_ACCOUNT,
        holderId: row.id,
        bankAccountId: bank.id,
        legalEntityId: bank.legalEntityId,
        gatewayCode: row.gatewayCode,
      });
    } catch (error: unknown) {
      // No transaction spans the two services, so the payout account that could not be held is taken back
      this.logger.warn(`Payout account ${row.id} could not hold bank account ${bank.id} — removing it`);
      await this.payments.send('payments.payoutAccounts.delete', headers, { id: row.id }).catch(() => {
        this.logger.error(`Payout account ${row.id} could not be removed after its hold on ${bank.id} failed`);
      });
      throw error;
    }
    return { success: true, message: 'Payout account added successfully.', data: PayoutAccountDto.from(row, bank) };
  }

  // Changes a payout account's gateway account id, refused when another payout account already uses it
  async update(dto: UpdatePayoutAccountDto, headers: NatsHeaders): Promise<SuccessResponseDto> {
    if (dto.gatewayAccountId !== undefined) {
      const existing = await this.payments.send<PayoutAccountRowDto>('payments.payoutAccounts.findById', headers, {
        id: dto.id,
      });
      await this.assertNoConflicts(
        {
          bankAccountId: existing.bankAccountId,
          paymentGatewayConfigId: existing.paymentGatewayConfigId,
          gatewayAccountId: dto.gatewayAccountId,
          excludeId: existing.id,
        },
        headers,
        existing.gatewayCode,
      );
    }
    this.logger.log(`payments.payoutAccounts.update — id: ${dto.id}`);
    return this.payments.send<SuccessResponseDto>('payments.payoutAccounts.update', headers, {
      id: dto.id,
      ...(dto.gatewayAccountId !== undefined && { gatewayAccountId: dto.gatewayAccountId }),
    });
  }

  // Returns a page of a bank account's payout accounts, each with its bank account
  async findForTable(
    bankAccountId: string,
    page: TablePageRequest,
    headers: NatsHeaders,
  ): Promise<{ result: PayoutAccountDto[]; count: number }> {
    const { result, count } = await this.payments.send<{ result: PayoutAccountRowDto[]; count: number }>(
      'payments.payoutAccounts.table',
      headers,
      { bankAccountId, page },
    );
    return { result: await this.withBanks(result), count };
  }

  // Lists every payout account of a legal entity, oldest first
  async list(legalEntityId: string, headers: NatsHeaders): Promise<PayoutAccountDto[]> {
    const rows = await this.payments.send<PayoutAccountRowDto[]>('payments.payoutAccounts.list', headers, {
      legalEntityId,
    });
    return this.withBanks(rows);
  }

  // Removes a payout account in payments and its hold on the bank account, the hold kept when payments refuses
  async delete(id: string, headers: NatsHeaders): Promise<SuccessResponseDto> {
    this.logger.log(`payments.payoutAccounts.delete — id: ${id}`);
    return this.database.runInTransaction(async () => {
      await this.bankAccountsService.releaseHold(PartyBankAccountHolderTypeValues.PAYOUT_ACCOUNT, id);
      return this.payments.send<SuccessResponseDto>('payments.payoutAccounts.delete', headers, { id });
    });
  }

  // Refuses a gateway account already used, or a gateway the bank account already pays out through, on each field
  private async assertNoConflicts(
    candidate: PayoutAccountCandidate,
    headers: NatsHeaders,
    knownGatewayCode?: string,
  ): Promise<void> {
    const { gatewayCodeTaken, gatewayAccountHolder } = await this.payments.send<PayoutAccountConflicts>(
      'payments.payoutAccounts.findConflicts',
      headers,
      {
        bankAccountId: candidate.bankAccountId,
        paymentGatewayConfigId: candidate.paymentGatewayConfigId,
        gatewayAccountId: candidate.gatewayAccountId,
        ...(candidate.excludeId ? { excludeId: candidate.excludeId } : {}),
      },
    );
    if (gatewayCodeTaken) {
      const gatewayCode = knownGatewayCode ?? (await this.gatewayCodeOf(candidate.paymentGatewayConfigId, headers));
      throw new ConflictException({
        label: 'Gateway Already Used',
        detail: `This bank account already pays out through ${gatewayCode}. Change that payout account instead.`,
        errors: [{ field: 'paymentGatewayConfigId', message: 'Gateway already used on this bank account' }],
      });
    }
    if (gatewayAccountHolder) {
      const legalEntityName = await this.legalEntityNameOf(gatewayAccountHolder.legalEntityId);
      throw new ConflictException({
        label: 'Gateway Account In Use',
        detail: `This account id is added on another bank account of ${legalEntityName}.`,
        errors: [{ field: 'gatewayAccountId', message: `Added on another bank account (${legalEntityName})` }],
      });
    }
  }

  // Returns the gateway a config connects, which payments holds
  private async gatewayCodeOf(paymentGatewayConfigId: string, headers: NatsHeaders): Promise<string> {
    const config = await this.payments.send<{ gatewayCode: string }>('payments.gatewayConfigs.findById', headers, {
      id: paymentGatewayConfigId,
    });
    return config.gatewayCode;
  }

  // Returns a legal entity's name from its party, or a plain phrase when it has none yet
  private async legalEntityNameOf(legalEntityId: string): Promise<string> {
    const party = await this.partiesRepository.findByLegalEntityId(legalEntityId);
    return party?.legalName ?? party?.displayName ?? 'another legal entity';
  }

  // Shapes payout accounts with their bank accounts, refusing one whose bank account is gone
  private async withBanks(rows: PayoutAccountRowDto[]): Promise<PayoutAccountDto[]> {
    if (rows.length === 0) return [];
    const ids = [...new Set(rows.map((row) => row.bankAccountId))];
    const accounts = await this.bankAccountsService.findLegalEntityAccountsByIds(ids);
    const banks = new Map<string, LegalEntityBankAccountDto>(accounts.map((account) => [account.id, account]));
    return rows.map((row) => {
      const bank = banks.get(row.bankAccountId);
      if (!bank) throw new NotFoundException(`Bank account ${row.bankAccountId} is not in commerce yet.`);
      return PayoutAccountDto.from(row, bank);
    });
  }
}
