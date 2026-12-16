import type { LogisticsProviderAccountDto } from '@domain/provider-accounts/dto/entity/logistics-provider-account.dto';
import type { CreateLogisticsProviderAccountDto } from '@domain/provider-accounts/dto/request/create-logistics-provider-account.dto';
import type { UpdateLogisticsProviderAccountDto } from '@domain/provider-accounts/dto/request/update-logistics-provider-account.dto';
import type { LogisticsProviderAccountVerificationResponseDto } from '@domain/provider-accounts/dto/response/logistics-provider-account-verification-response.dto';
import type { LogisticsProviderAccountsPageResponseDto } from '@domain/provider-accounts/dto/response/logistics-provider-accounts-page-response.dto';
import type { LogisticsWebhookCheckStartedResponseDto } from '@domain/provider-accounts/dto/response/logistics-webhook-check-response.dto';
import { ProviderAccountsDomainService } from '@domain/provider-accounts/services/provider-accounts.service';
import { ProviderRegistry } from '@domain/providers/provider-registry';
import { Injectable, Logger } from '@nestjs/common';
import type { TablePageRequest } from '@vritti/api-sdk/data-table';
import { BadRequestException, ConflictException } from '@vritti/api-sdk/exceptions';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { LogisticsAccountModeValues } from '@/db/schema';

const PG_REFERENCED_ROW_CODES: ReadonlySet<string> = new Set(['23503', '23001']);

@Injectable()
export class AccountsRootService {
  private readonly logger = new Logger(AccountsRootService.name);

  constructor(
    private readonly registry: ProviderRegistry,
    private readonly accounts: ProviderAccountsDomainService,
  ) {}

  // Adds an account at a provider once the provider has accepted its credentials
  async create(dto: CreateLogisticsProviderAccountDto): Promise<CreateResponseDto<LogisticsProviderAccountDto>> {
    const credentials = this.registry.checkCredentials(dto.providerCode, dto.credentials);
    await this.registry.resolve(dto.providerCode).verifyCredentials(credentials, dto.mode);
    this.logger.log(`Verified new ${dto.providerCode} credentials (${dto.mode})`);
    return this.accounts.create(dto, credentials, new Date());
  }

  // Changes an account; new credentials, or the saved ones on a new mode, are checked with the provider first
  async update(id: string, dto: Omit<UpdateLogisticsProviderAccountDto, 'id'>): Promise<SuccessResponseDto> {
    const existing = await this.accounts.requireById(id);
    const modeChanged = dto.mode !== undefined && dto.mode !== existing.mode;
    if (dto.credentials === undefined && !modeChanged) return this.accounts.update(existing, dto, null);

    const changed =
      dto.credentials !== undefined ? this.registry.checkCredentials(existing.providerCode, dto.credentials) : null;
    const mode = dto.mode ?? existing.mode;
    await this.registry
      .resolve(existing.providerCode)
      .verifyCredentials(changed ?? this.accounts.decryptCredentials(existing), mode);
    this.logger.log(`Verified ${existing.providerCode} credentials of account ${existing.id} (${mode})`);
    return this.accounts.update(existing, dto, changed, new Date());
  }

  // Has the provider check an account's stored credentials, then records the pass on it
  async verify(id: string): Promise<LogisticsProviderAccountVerificationResponseDto> {
    const existing = await this.accounts.requireById(id);
    await this.registry
      .resolve(existing.providerCode)
      .verifyCredentials(this.accounts.decryptCredentials(existing), existing.mode);
    return this.accounts.markVerified(existing);
  }

  // Has the provider send an update to the account's webhook by booking and cancelling a dummy shipment; test system only
  async startWebhookCheck(id: string): Promise<LogisticsWebhookCheckStartedResponseDto> {
    const existing = await this.accounts.requireById(id);
    if (!existing.verifiedAt) {
      throw new BadRequestException({
        label: 'Credentials Not Verified',
        detail: 'Save the account with credentials the provider accepts before checking its webhook.',
      });
    }
    if (existing.mode !== LogisticsAccountModeValues.TEST) {
      throw new BadRequestException({
        label: 'Test Accounts Only',
        detail: 'A test update books a shipment, so it is only sent on the provider’s test system.',
      });
    }

    const { reference } = await this.registry
      .resolve(existing.providerCode)
      .sendWebhookTest(this.accounts.decryptCredentials(existing), existing.mode);
    this.logger.log(`Sent ${existing.providerCode} webhook test for account ${existing.id} — ${reference}`);
    return { success: true, message: `Test shipment ${reference} booked.`, reference };
  }

  // Returns a page of the organization's accounts for the data table
  async table(page: TablePageRequest): Promise<LogisticsProviderAccountsPageResponseDto> {
    return this.accounts.findForTable(page);
  }

  // Lists the organization's accounts at every provider
  async list(): Promise<LogisticsProviderAccountDto[]> {
    return this.accounts.list();
  }

  // Removes an account no level ships with
  async delete(id: string): Promise<SuccessResponseDto> {
    const existing = await this.accounts.requireById(id);
    try {
      return await this.accounts.delete(existing);
    } catch (error: unknown) {
      // Reports a level that picked the account after the count was read, which still holds the foreign key
      if (isForeignKeyViolation(error)) {
        throw new ConflictException({
          label: 'Account In Use',
          detail: 'A level ships with this account. Pick another account there first.',
        });
      }
      throw error;
    }
  }
}

// Detects a Postgres foreign-key violation (23503, or 23001 for ON DELETE RESTRICT), however deep the driver wrapped it
function isForeignKeyViolation(error: unknown, depth = 0): boolean {
  if (!error || typeof error !== 'object' || depth > 5) return false;
  const candidate = error as { code?: unknown; cause?: unknown };
  if (typeof candidate.code === 'string' && PG_REFERENCED_ROW_CODES.has(candidate.code)) return true;
  return isForeignKeyViolation(candidate.cause, depth + 1);
}
