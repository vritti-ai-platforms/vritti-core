import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import type { TablePageRequest } from '@vritti/api-sdk/data-table';
import { and, eq } from '@vritti/api-sdk/drizzle-orm';
import { ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { paymentGatewayConfigs, payoutAccounts } from '@/db/schema';
import { PayoutAccountRowDto } from '../dto/entity/payout-account-row.dto';
import type { PayoutAccountConflictsResponseDto } from '../dto/response/payout-account-conflicts-response.dto';
import type { PayoutAccountsPageResponseDto } from '../dto/response/payout-accounts-page-response.dto';
import {
  type PayoutAccountCandidate,
  type PayoutAccountDetail,
  PayoutAccountsDomainRepository,
} from '../repositories/payout-accounts.repository';

const BANK_GATEWAY_CONSTRAINT = 'uq_payout_accounts_bank_gateway';
const CONFIG_ACCOUNT_CONSTRAINT = 'uq_payout_accounts_config_account';
const PG_UNIQUE_VIOLATION = '23505';

@Injectable()
export class PayoutAccountsDomainService {
  private readonly logger = new Logger(PayoutAccountsDomainService.name);

  private static readonly FIELD_MAP: FieldMap = {
    legalEntityId: { column: payoutAccounts.legalEntityId, type: 'string' },
    gatewayAccountId: { column: payoutAccounts.gatewayAccountId, type: 'string' },
    isMainAccount: { column: payoutAccounts.isMainAccount, type: 'boolean' },
    gatewayCode: { column: payoutAccounts.gatewayCode, type: 'string' },
    kind: { column: paymentGatewayConfigs.kind, type: 'string' },
    createdAt: { column: payoutAccounts.createdAt, type: 'string' },
  };

  constructor(private readonly payoutAccountRepository: PayoutAccountsDomainRepository) {}

  // Stores a checked payout account of a legal entity's bank account, with its config's gateway code
  async create(
    legalEntityId: string,
    candidate: PayoutAccountCandidate,
    isMainAccount: boolean,
  ): Promise<PayoutAccountRowDto> {
    const created = await this.refusingConflicts(candidate.gatewayCode, () =>
      this.payoutAccountRepository.create({ legalEntityId, ...candidate, isMainAccount }),
    );
    const row = await this.requireById(created.id);

    this.logger.log(`Created payout account ${row.id} on bank account ${row.bankAccountId}`);
    return PayoutAccountRowDto.from(row);
  }

  // Changes the guarded row's gateway account id, with the main-account flag the caller worked out again
  async update(
    existing: PayoutAccountDetail,
    gatewayAccountId?: string,
    isMainAccount?: boolean,
  ): Promise<SuccessResponseDto> {
    await this.refusingConflicts(existing.gatewayCode, () =>
      this.payoutAccountRepository.update(existing.id, {
        ...(gatewayAccountId !== undefined && { gatewayAccountId }),
        ...(isMainAccount !== undefined && { isMainAccount }),
      }),
    );

    this.logger.log(`Updated payout account ${existing.id}`);
    return { success: true, message: 'Payout account updated successfully.' };
  }

  // Returns one payout account with its gateway and payout channel count
  async findById(id: string): Promise<PayoutAccountRowDto> {
    return PayoutAccountRowDto.from(await this.requireById(id));
  }

  // Loads the one row a write guards on; RLS hides other organizations' rows, so a miss is a 404
  async requireById(id: string): Promise<PayoutAccountDetail> {
    const row = await this.payoutAccountRepository.findDetailById(id);
    if (!row) throw new NotFoundException('Payout account not found.');
    return row;
  }

  // Returns a page of a bank account's payout accounts for the data table
  async findForTable(bankAccountId: string, page: TablePageRequest): Promise<PayoutAccountsPageResponseDto> {
    const { filters, search, sort, pagination } = page;
    const fieldMap = PayoutAccountsDomainService.FIELD_MAP;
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
    return { result: result.map((row) => PayoutAccountRowDto.from(row)), count };
  }

  // Lists every payout account of a legal entity, oldest first
  async findByLegalEntity(legalEntityId: string): Promise<PayoutAccountRowDto[]> {
    const rows = await this.payoutAccountRepository.findByLegalEntity(legalEntityId);
    return rows.map((row) => PayoutAccountRowDto.from(row));
  }

  // Reports whether the bank account already uses the gateway, and which legal entity already holds the account id
  findConflicts(candidate: PayoutAccountCandidate, excludeId?: string): Promise<PayoutAccountConflictsResponseDto> {
    return this.payoutAccountRepository.findConflicts(candidate, excludeId);
  }

  // Removes the guarded row, refused while any payout channel has it switched on
  async delete(existing: PayoutAccountDetail): Promise<SuccessResponseDto> {
    if (existing.payoutChannelCount > 0) {
      const count = existing.payoutChannelCount;
      throw new ConflictException({
        label: 'Payout Account In Use',
        detail: `This payout account is switched on in ${pluralize('payout', count, true)}. Switch it off in the Payouts tab first.`,
      });
    }
    await this.payoutAccountRepository.delete(existing.id);

    this.logger.log(`Deleted payout account ${existing.id}`);
    return { success: true, message: 'Payout account removed successfully.' };
  }

  // Runs a write, turning a unique violation into the 409 on the field that collided
  private async refusingConflicts<T>(gatewayCode: string, write: () => Promise<T>): Promise<T> {
    try {
      return await write();
    } catch (error: unknown) {
      const constraint = violatedConstraint(error);
      if (constraint === BANK_GATEWAY_CONSTRAINT) {
        throw new ConflictException({
          label: 'Gateway Already Used',
          detail: `This bank account already pays out through ${gatewayCode}. Change that payout account instead.`,
          errors: [{ field: 'paymentGatewayConfigId', message: 'Gateway already used on this bank account' }],
        });
      }
      if (constraint === CONFIG_ACCOUNT_CONSTRAINT) {
        throw new ConflictException({
          label: 'Gateway Account In Use',
          detail: 'This account id is added on another bank account.',
          errors: [{ field: 'gatewayAccountId', message: 'Added on another bank account' }],
        });
      }
      throw error;
    }
  }
}

// Returns the constraint a Postgres unique violation names, however deep the driver wrapped it
function violatedConstraint(error: unknown, depth = 0): string | null {
  if (typeof error !== 'object' || error === null || depth > 5) return null;
  const code: unknown = Reflect.get(error, 'code');
  if (typeof code === 'string') {
    const constraint: unknown = Reflect.get(error, 'constraint');
    return code === PG_UNIQUE_VIOLATION && typeof constraint === 'string' ? constraint : null;
  }
  return violatedConstraint(Reflect.get(error, 'cause'), depth + 1);
}
