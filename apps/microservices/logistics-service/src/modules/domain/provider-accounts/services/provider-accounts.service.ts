import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import type { TablePageRequest } from '@vritti/api-sdk/data-table';
import { and } from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { CredentialsCryptoService } from '@/common/services/credentials-crypto.service';
import {
  type LogisticsAccountMode,
  type NewProviderAccount,
  type ProviderAccount,
  providerAccounts,
} from '@/db/schema';
import { CourierAccountDto } from '../dto/entity/courier-account.dto';
import { LogisticsProviderAccountDto } from '../dto/entity/logistics-provider-account.dto';
import type { CreateLogisticsProviderAccountDto } from '../dto/request/create-logistics-provider-account.dto';
import type { UpdateLogisticsProviderAccountDto } from '../dto/request/update-logistics-provider-account.dto';
import type { LogisticsProviderAccountVerificationResponseDto } from '../dto/response/logistics-provider-account-verification-response.dto';
import type { LogisticsProviderAccountsPageResponseDto } from '../dto/response/logistics-provider-accounts-page-response.dto';
import { LogisticsProviderAccountStatusValues, logisticsProviderAccountStatus } from '../provider-account-status';
import {
  type ProviderAccountDetail,
  ProviderAccountsDomainRepository,
} from '../repositories/provider-accounts.repository';

export interface LogisticsWebhookTarget {
  id: string;
  providerCode: string;
}

export interface ProviderAccountConnection {
  id: string;
  providerCode: string;
  mode: LogisticsAccountMode;
  credentials: Record<string, string>;
}

@Injectable()
export class ProviderAccountsDomainService {
  private readonly logger = new Logger(ProviderAccountsDomainService.name);

  private static readonly FIELD_MAP: FieldMap = {
    label: { column: providerAccounts.label, type: 'string' },
    providerCode: { column: providerAccounts.providerCode, type: 'string' },
    mode: { column: providerAccounts.mode, type: 'string' },
    verifiedAt: { column: providerAccounts.verifiedAt, type: 'string' },
    createdAt: { column: providerAccounts.createdAt, type: 'string' },
  };

  constructor(
    private readonly repository: ProviderAccountsDomainRepository,
    private readonly crypto: CredentialsCryptoService,
  ) {}

  // Adds an account at a provider with the credential set the caller has just had the provider verify
  async create(
    dto: CreateLogisticsProviderAccountDto,
    credentials: Record<string, string>,
    credentialsVerifiedAt: Date,
  ): Promise<CreateResponseDto<LogisticsProviderAccountDto>> {
    await this.assertFree({ providerCode: dto.providerCode, label: dto.label, webhookCode: dto.webhookCode });

    const created = await this.repository.create({
      providerCode: dto.providerCode,
      label: dto.label,
      mode: dto.mode,
      credentials: this.crypto.encrypt(JSON.stringify(credentials)),
      webhookSecret: dto.webhookSecret ? this.crypto.encrypt(dto.webhookSecret) : null,
      verifiedAt: credentialsVerifiedAt,
      webhookCode: dto.webhookCode,
      logoLightUrl: dto.logoLightUrl ?? null,
      logoDarkUrl: dto.logoDarkUrl ?? null,
      // Leaves each setting the caller left out to the column's default
      ...(dto.pricingBasis != null && { pricingBasis: dto.pricingBasis }),
      ...(dto.volumetricDivisor != null && { volumetricDivisor: dto.volumetricDivisor }),
      ...(dto.multiPackageEnabled != null && { multiPackageEnabled: dto.multiPackageEnabled }),
    });

    this.logger.log(`Added logistics provider account ${created.id} (${created.providerCode})`);
    return {
      success: true,
      message: `${created.label} added successfully.`,
      data: LogisticsProviderAccountDto.from({ ...created, assignmentCount: 0 }),
    };
  }

  // Changes the guarded account; new credentials or a new mode are saved only once the provider has verified them
  async update(
    existing: ProviderAccountDetail,
    dto: Omit<UpdateLogisticsProviderAccountDto, 'id'>,
    credentials: Record<string, string> | null,
    credentialsVerifiedAt?: Date,
  ): Promise<SuccessResponseDto> {
    if (dto.label !== undefined && dto.label !== existing.label) {
      await this.assertFree({ providerCode: existing.providerCode, label: dto.label }, existing.id);
    }
    const modeChanged = dto.mode !== undefined && dto.mode !== existing.mode;
    const recheck = credentials !== null || modeChanged;
    if (recheck && !credentialsVerifiedAt) {
      throw new BadRequestException({
        label: 'Credentials Not Verified',
        detail: 'New credentials or a new mode are saved only after the provider has verified them.',
        errors: [{ field: 'credentials', message: 'Not verified' }],
      });
    }

    const fields: Partial<NewProviderAccount> = {
      ...(dto.label !== undefined && { label: dto.label }),
      ...(dto.mode !== undefined && { mode: dto.mode }),
      ...(credentials && { credentials: this.crypto.encrypt(JSON.stringify(credentials)) }),
      ...(recheck && { verifiedAt: credentialsVerifiedAt }),
      // Clears the webhook proof, as another token or system may be another account where the URL is not registered
      ...(recheck && { webhookVerifiedAt: null }),
      ...(dto.webhookSecret !== undefined && {
        webhookSecret: dto.webhookSecret ? this.crypto.encrypt(dto.webhookSecret) : null,
      }),
      ...(dto.logoLightUrl !== undefined && { logoLightUrl: dto.logoLightUrl }),
      ...(dto.logoDarkUrl !== undefined && { logoDarkUrl: dto.logoDarkUrl }),
      ...(dto.pricingBasis != null && { pricingBasis: dto.pricingBasis }),
      ...(dto.volumetricDivisor != null && { volumetricDivisor: dto.volumetricDivisor }),
      ...(dto.multiPackageEnabled != null && { multiPackageEnabled: dto.multiPackageEnabled }),
    };
    await this.repository.update(existing.id, fields);

    this.logger.log(`Updated logistics provider account ${existing.id}`);
    return { success: true, message: `${dto.label ?? existing.label} updated successfully.` };
  }

  // Records that the provider accepted the guarded account's stored credentials
  async markVerified(existing: ProviderAccountDetail): Promise<LogisticsProviderAccountVerificationResponseDto> {
    const verifiedAt = new Date();
    await this.repository.update(existing.id, { verifiedAt });

    this.logger.log(`Verified logistics provider account ${existing.id}`);
    return {
      success: true,
      message: `${existing.label} verified successfully.`,
      data: { verifiedAt: verifiedAt.toISOString() },
    };
  }

  // Records an update reaching the account's webhook URL: the first proves the URL is registered, each one that it lives
  async markWebhookReceived(id: string): Promise<void> {
    const row = await this.repository.findById(id);
    if (!row) return;
    const now = new Date();
    await this.repository.update(id, {
      lastWebhookAt: now,
      ...(row.webhookVerifiedAt ? {} : { webhookVerifiedAt: now }),
    });
    if (!row.webhookVerifiedAt) this.logger.log(`First webhook update received for logistics provider account ${id}`);
  }

  // Returns a page of the organization's accounts for the data table
  async findForTable(page: TablePageRequest): Promise<LogisticsProviderAccountsPageResponseDto> {
    const { filters, search, sort, pagination } = page;
    const fieldMap = ProviderAccountsDomainService.FIELD_MAP;
    const { result, count } = await this.repository.findForTable({
      where: and(FilterProcessor.buildWhere(filters, fieldMap), FilterProcessor.buildSearch(search, fieldMap)),
      orderBy: FilterProcessor.buildOrderBy(sort, fieldMap),
      limit: pagination.limit,
      offset: pagination.offset,
    });

    this.logger.log(`Fetched logistics provider accounts table (${count} results)`);
    return { result: result.map((row) => LogisticsProviderAccountDto.from(row)), count };
  }

  // Lists the organization's accounts, grouped by provider
  async list(): Promise<LogisticsProviderAccountDto[]> {
    const rows = await this.repository.findAllDetails();
    return rows.map((row) => LogisticsProviderAccountDto.from(row));
  }

  // Returns the accounts with these ids that may ship, in the order the ids are given
  async findActiveByIds(ids: string[]): Promise<CourierAccountDto[]> {
    const rows = await this.repository.findByIds([...new Set(ids)]);
    return ids.flatMap((id) => {
      const row = rows.find((candidate) => candidate.id === id);
      if (!row || logisticsProviderAccountStatus(row) !== LogisticsProviderAccountStatusValues.ACTIVE) return [];
      return [CourierAccountDto.from(row)];
    });
  }

  // Returns the account a webhook's code names at the provider
  async findWebhookTarget(providerCode: string, webhookCode: string): Promise<LogisticsWebhookTarget | undefined> {
    const row = await this.repository.findByWebhookCode(providerCode, webhookCode);
    if (!row) return undefined;
    return { id: row.id, providerCode: row.providerCode };
  }

  // Loads the one row a write guards on; RLS hides other organizations' rows, so a miss is a 404
  async requireById(id: string): Promise<ProviderAccountDetail> {
    const row = await this.repository.findDetailById(id);
    if (!row) throw new NotFoundException('Logistics provider account not found.');
    return row;
  }

  // Loads an account with its decrypted credentials for one provider call; they never reach a response or a log
  async requireConnection(id: string): Promise<ProviderAccountConnection> {
    const row = await this.repository.findById(id);
    if (!row) throw new NotFoundException('Logistics provider account not found.');
    return { id: row.id, providerCode: row.providerCode, mode: row.mode, credentials: this.decryptCredentials(row) };
  }

  // Decrypts an account's stored credentials for one provider call; they never reach a response
  decryptCredentials(row: ProviderAccount): Record<string, string> {
    return JSON.parse(this.crypto.decrypt(row.credentials)) as Record<string, string>;
  }

  // Removes the guarded account, refused while a level ships with it; its webhook code is free again afterwards
  async delete(existing: ProviderAccountDetail): Promise<SuccessResponseDto> {
    if (existing.assignmentCount > 0) {
      const count = existing.assignmentCount;
      throw new ConflictException({
        label: 'Account In Use',
        detail: `${pluralize('level', count, true)} ${count === 1 ? 'ships' : 'ship'} with this account. Pick another account there first.`,
      });
    }
    await this.repository.delete(existing.id);

    this.logger.log(`Deleted logistics provider account ${existing.id}`);
    return { success: true, message: `${existing.label} removed successfully.` };
  }

  // Refuses a second account with the label or the webhook code at the provider, each on its field
  private async assertFree(
    candidate: { providerCode: string; label?: string; webhookCode?: string },
    excludeId?: string,
  ): Promise<void> {
    const { labelTaken, webhookCodeTaken } = await this.repository.findConflicts(candidate, excludeId);
    if (labelTaken) {
      throw new ConflictException({
        label: 'Label Already Used',
        detail: `This organization already has a ${candidate.providerCode} account with this label. Use a different label.`,
        errors: [{ field: 'label', message: 'Already used' }],
      });
    }
    if (webhookCodeTaken) {
      throw new ConflictException({
        label: 'Webhook Code Already Used',
        detail: `Another ${candidate.providerCode} account of this organization uses this webhook code. Use a different code.`,
        errors: [{ field: 'webhookCode', message: 'Already used' }],
      });
    }
  }
}
