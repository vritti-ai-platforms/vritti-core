import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import { type TablePageRequest } from '@vritti/api-sdk/data-table';
import { and, eq } from '@vritti/api-sdk/drizzle-orm';
import { ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type PayoutAccount, paymentGatewayConfigs, payoutAccounts } from '@/db/schema';
import { PayoutAccountDto } from '../dto/entity/payout-account.dto';
import type { CreatePayoutAccountDto } from '../dto/request/create-payout-account.dto';
import type { PayoutBank } from '../dto/request/payout-bank';
import type { UpdatePayoutAccountDto } from '../dto/request/update-payout-account.dto';
import { type PayoutAccountDetail, PayoutAccountDomainRepository } from '../repositories/payout-account.repository';

@Injectable()
export class PayoutAccountDomainService {
  private readonly logger = new Logger(PayoutAccountDomainService.name);

  private static readonly FIELD_MAP: FieldMap = {
    legalEntityId: { column: payoutAccounts.legalEntityId, type: 'string' },
    gatewayAccountId: { column: payoutAccounts.gatewayAccountId, type: 'string' },
    isMainAccount: { column: payoutAccounts.isMainAccount, type: 'boolean' },
    gatewayCode: { column: payoutAccounts.gatewayCode, type: 'string' },
    kind: { column: paymentGatewayConfigs.kind, type: 'string' },
    createdAt: { column: payoutAccounts.createdAt, type: 'string' },
  };

  constructor(private readonly payoutAccountRepository: PayoutAccountDomainRepository) {}

  // Lists every payout account of a legal entity for the payout channel picker
  findByLegalEntity(legalEntityId: string): Promise<PayoutAccountDetail[]> {
    return this.payoutAccountRepository.findByLegalEntity(legalEntityId);
  }

  // Lists the payout accounts paying into a bank account
  findByBankAccount(bankAccountId: string): Promise<PayoutAccount[]> {
    return this.payoutAccountRepository.findByBankAccount(bankAccountId);
  }

  // Returns a page of a bank account's payout accounts for the data table
  async findForTable(
    bankAccountId: string,
    page: TablePageRequest,
  ): Promise<{ result: PayoutAccountDetail[]; count: number }> {
    const { filters, search, sort, pagination } = page;
    const fieldMap = PayoutAccountDomainService.FIELD_MAP;
    const { result, count } = await this.payoutAccountRepository.findForTable({
      where: and(
        eq(payoutAccounts.bankAccountId, bankAccountId),
        FilterProcessor.buildWhere(filters, fieldMap),
        FilterProcessor.buildSearch(search, fieldMap),
      ),
      orderBy: FilterProcessor.buildOrderBy(sort, fieldMap),
      limit: pagination.limit,
      offset: pagination.offset,
    });

    this.logger.log(`Fetched payout accounts table for bank account ${bankAccountId} (${count} results)`);
    return { result, count };
  }

  // Loads the one row a write guards on; RLS hides other organizations' rows, so a miss is a 404
  async requireById(id: string): Promise<PayoutAccountDetail> {
    const row = await this.payoutAccountRepository.findDetailById(id);
    if (!row) throw new NotFoundException('Payout account not found.');
    return row;
  }

  // Stores a checked payout account of the bank account's legal entity, with its config's gateway code; holdBankAccount
  // runs inside the insert's transaction, so a refused hold leaves nothing behind
  async create(
    orgId: string,
    target: { legalEntityId: string; gatewayCode: string; bank: PayoutBank },
    dto: CreatePayoutAccountDto,
    isMainAccount: boolean,
    holdBankAccount: (payoutAccountId: string) => Promise<unknown>,
  ): Promise<CreateResponseDto<PayoutAccountDto>> {
    const candidate = {
      bankAccountId: dto.bankAccountId,
      paymentGatewayConfigId: dto.paymentGatewayConfigId,
      gatewayCode: target.gatewayCode,
      gatewayAccountId: dto.gatewayAccountId,
    };
    await this.assertNoConflicts(candidate);
    const created = await this.payoutAccountRepository.transaction(async () => {
      const inserted = await this.payoutAccountRepository.create({
        organizationId: orgId,
        legalEntityId: target.legalEntityId,
        ...candidate,
        isMainAccount,
      });
      await holdBankAccount(inserted.id);
      return inserted;
    });
    const row = await this.requireById(created.id);

    this.logger.log(`Created payout account ${row.id} on bank account ${row.bankAccountId}`);
    return {
      success: true,
      message: 'Payout account added successfully.',
      data: PayoutAccountDto.from(row, target.bank),
    };
  }

  // Changes the guarded row's gateway account id, with the main-account flag the caller worked out again
  async update(
    existing: PayoutAccountDetail,
    dto: UpdatePayoutAccountDto,
    isMainAccount?: boolean,
  ): Promise<SuccessResponseDto> {
    if (dto.gatewayAccountId !== undefined) {
      await this.assertNoConflicts({ ...existing, gatewayAccountId: dto.gatewayAccountId }, existing.id);
    }
    await this.payoutAccountRepository.update(existing.id, {
      ...(dto.gatewayAccountId !== undefined && { gatewayAccountId: dto.gatewayAccountId }),
      ...(isMainAccount !== undefined && { isMainAccount }),
    });

    this.logger.log(`Updated payout account ${existing.id}`);
    return { success: true, message: 'Payout account updated successfully.' };
  }

  // Removes the guarded row, refused while any payout channel has it switched on; releaseHold runs inside the delete's
  // transaction, so the row stays when the hold can't be released
  async delete(existing: PayoutAccountDetail, releaseHold: () => Promise<unknown>): Promise<SuccessResponseDto> {
    if (existing.payoutChannelCount > 0) {
      const count = existing.payoutChannelCount;
      throw new ConflictException({
        label: 'Payout Account In Use',
        detail: `This payout account is switched on in ${pluralize('payout', count, true)}. Switch it off in the Payouts tab first.`,
      });
    }
    await this.payoutAccountRepository.transaction(async () => {
      await this.payoutAccountRepository.delete(existing.id);
      await releaseHold();
    });

    this.logger.log(`Deleted payout account ${existing.id}`);
    return { success: true, message: 'Payout account removed successfully.' };
  }

  // Refuses a gateway account already used, or a gateway the bank account already pays out through, on each field
  private async assertNoConflicts(
    candidate: Pick<PayoutAccount, 'bankAccountId' | 'paymentGatewayConfigId' | 'gatewayCode' | 'gatewayAccountId'>,
    excludeId?: string,
  ): Promise<void> {
    const { gatewayCodeTaken, gatewayAccountHolder } = await this.payoutAccountRepository.findConflicts(
      candidate,
      excludeId,
    );
    if (gatewayCodeTaken) {
      throw new ConflictException({
        label: 'Gateway Already Used',
        detail: `This bank account already pays out through ${candidate.gatewayCode}. Change that payout account instead.`,
        errors: [{ field: 'paymentGatewayConfigId', message: 'Gateway already used on this bank account' }],
      });
    }
    if (gatewayAccountHolder) {
      const { legalEntityName } = gatewayAccountHolder;
      throw new ConflictException({
        label: 'Gateway Account In Use',
        detail: `This account id is added on another bank account of ${legalEntityName}.`,
        errors: [{ field: 'gatewayAccountId', message: `Added on another bank account (${legalEntityName})` }],
      });
    }
  }
}
