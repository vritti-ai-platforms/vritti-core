import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import { type TablePageRequest } from '@vritti/api-sdk/data-table';
import { and } from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type LogisticsProviderAccount, logisticsProviderAccounts } from '@/db/schema';
import { PaymentCredentialsCryptoService } from '@/services/payment-credentials-crypto.service';
import { LogisticsProviderAccountDto } from '../dto/entity/logistics-provider-account.dto';
import type { CreateLogisticsProviderAccountDto } from '../dto/request/create-logistics-provider-account.dto';
import type { UpdateLogisticsProviderAccountDto } from '../dto/request/update-logistics-provider-account.dto';
import type { LogisticsProviderAccountVerificationResponseDto } from '../dto/response/logistics-provider-account-verification-response.dto';
import type { LogisticsProviderAccountsPageResponseDto } from '../dto/response/logistics-provider-accounts-page-response.dto';
import { isSupportedProvider, PROVIDER_CREDENTIAL_FIELDS } from '../provider-credential-fields';
import {
  type LogisticsProviderAccountDetail,
  LogisticsProviderAccountDomainRepository,
} from '../repositories/logistics-provider-account.repository';

export interface LogisticsWebhookTarget {
  id: string;
  providerCode: string;
}

@Injectable()
export class LogisticsProviderAccountDomainService {
  private readonly logger = new Logger(LogisticsProviderAccountDomainService.name);

  private static readonly FIELD_MAP: FieldMap = {
    label: { column: logisticsProviderAccounts.label, type: 'string' },
    providerCode: { column: logisticsProviderAccounts.providerCode, type: 'string' },
    mode: { column: logisticsProviderAccounts.mode, type: 'string' },
    verifiedAt: { column: logisticsProviderAccounts.verifiedAt, type: 'string' },
    createdAt: { column: logisticsProviderAccounts.createdAt, type: 'string' },
  };

  constructor(
    private readonly accountRepository: LogisticsProviderAccountDomainRepository,
    // The one key core encrypts third-party credentials with
    private readonly crypto: PaymentCredentialsCryptoService,
  ) {}

  // Lists the organization's accounts, grouped by provider
  async list(): Promise<LogisticsProviderAccountDto[]> {
    const rows = await this.accountRepository.findAllDetails();
    return rows.map((row) => LogisticsProviderAccountDto.from(row));
  }

  // Returns a page of the organization's accounts for the data table
  async findForTable(page: TablePageRequest): Promise<LogisticsProviderAccountsPageResponseDto> {
    const { filters, search, sort, pagination } = page;
    const fieldMap = LogisticsProviderAccountDomainService.FIELD_MAP;
    const { result, count } = await this.accountRepository.findForTable({
      where: and(FilterProcessor.buildWhere(filters, fieldMap), FilterProcessor.buildSearch(search, fieldMap)),
      orderBy: FilterProcessor.buildOrderBy(sort, fieldMap),
      limit: pagination.limit,
      offset: pagination.offset,
    });

    this.logger.log(`Fetched logistics provider accounts table (${count} results)`);
    return { result: result.map((row) => LogisticsProviderAccountDto.from(row)), count };
  }

  // Loads the one row a write guards on; RLS hides other organizations' rows, so a miss is a 404
  async requireById(id: string): Promise<LogisticsProviderAccountDetail> {
    const row = await this.accountRepository.findDetailById(id);
    if (!row) throw new NotFoundException('Logistics provider account not found.');
    return row;
  }

  // Adds an account at a provider, whose credentials the caller has just had the provider verify
  async create(
    orgId: string,
    dto: CreateLogisticsProviderAccountDto,
    credentialsVerifiedAt: Date,
  ): Promise<CreateResponseDto<LogisticsProviderAccountDto>> {
    const credentials = this.validateCredentials(dto.providerCode, dto.credentials);
    await this.assertFree({ providerCode: dto.providerCode, label: dto.label, webhookCode: dto.webhookCode });

    const created = await this.accountRepository.create({
      organizationId: orgId,
      providerCode: dto.providerCode,
      label: dto.label,
      mode: dto.mode,
      credentials: this.crypto.encrypt(JSON.stringify(credentials)),
      webhookSecret: dto.webhookSecret ? this.crypto.encrypt(dto.webhookSecret) : null,
      verifiedAt: credentialsVerifiedAt,
      webhookCode: dto.webhookCode,
      logoLightUrl: dto.logoLightUrl ?? null,
      logoDarkUrl: dto.logoDarkUrl ?? null,
      // Left out, each takes the column's default
      ...(dto.pricingBasis != null && { pricingBasis: dto.pricingBasis }),
      ...(dto.volumetricDivisor != null && { volumetricDivisor: dto.volumetricDivisor }),
      ...(dto.multiPackageEnabled != null && { multiPackageEnabled: dto.multiPackageEnabled }),
    });

    this.logger.log(`Added logistics provider account ${created.id} (${created.providerCode}) for org ${orgId}`);
    return {
      success: true,
      message: `${created.label} added successfully.`,
      data: LogisticsProviderAccountDto.from({ ...created, assignmentCount: 0 }),
    };
  }

  // Changes the guarded account. New credentials or a new mode are saved only once the provider has verified them
  async update(
    existing: LogisticsProviderAccountDetail,
    dto: UpdateLogisticsProviderAccountDto,
    credentialsVerifiedAt?: Date,
  ): Promise<SuccessResponseDto> {
    const credentials =
      dto.credentials !== undefined ? this.validateCredentials(existing.providerCode, dto.credentials) : null;
    if (dto.label !== undefined && dto.label !== existing.label) {
      await this.assertFree({ providerCode: existing.providerCode, label: dto.label }, existing.id);
    }
    const modeChanged = dto.mode !== undefined && dto.mode !== existing.mode;
    if ((credentials || modeChanged) && !credentialsVerifiedAt) {
      throw new BadRequestException({
        label: 'Credentials Not Verified',
        detail: 'New credentials or a new mode are saved only after the provider has verified them.',
        errors: [{ field: 'credentials', message: 'Not verified' }],
      });
    }

    const fields: Partial<LogisticsProviderAccount> = {
      ...(dto.label !== undefined && { label: dto.label }),
      ...(dto.mode !== undefined && { mode: dto.mode }),
      ...(credentials && { credentials: this.crypto.encrypt(JSON.stringify(credentials)) }),
      ...((credentials || modeChanged) && { verifiedAt: credentialsVerifiedAt }),
      // Another token or the other system may be another account at the provider, where the URL is not registered
      ...((credentials || modeChanged) && { webhookVerifiedAt: null }),
      ...(dto.webhookSecret !== undefined && {
        webhookSecret: dto.webhookSecret ? this.crypto.encrypt(dto.webhookSecret) : null,
      }),
      ...(dto.logoLightUrl !== undefined && { logoLightUrl: dto.logoLightUrl }),
      ...(dto.logoDarkUrl !== undefined && { logoDarkUrl: dto.logoDarkUrl }),
      ...(dto.pricingBasis != null && { pricingBasis: dto.pricingBasis }),
      ...(dto.volumetricDivisor != null && { volumetricDivisor: dto.volumetricDivisor }),
      ...(dto.multiPackageEnabled != null && { multiPackageEnabled: dto.multiPackageEnabled }),
    };
    await this.accountRepository.update(existing.id, fields);

    this.logger.log(`Updated logistics provider account ${existing.id}`);
    return { success: true, message: `${dto.label ?? existing.label} updated successfully.` };
  }

  // Records an update that arrived at the account's webhook URL: the first one shows the URL is registered at the
  // provider, every one marks the webhook as still alive
  async markWebhookReceived(id: string): Promise<void> {
    const row = await this.accountRepository.findById(id);
    if (!row) return;
    const now = new Date();
    await this.accountRepository.update(id, {
      lastWebhookAt: now,
      ...(row.webhookVerifiedAt ? {} : { webhookVerifiedAt: now }),
    });
    if (!row.webhookVerifiedAt) this.logger.log(`First webhook update received for logistics provider account ${id}`);
  }

  // Returns the account a public webhook's code names at the provider
  async findWebhookTarget(providerCode: string, webhookCode: string): Promise<LogisticsWebhookTarget | undefined> {
    const row = await this.accountRepository.findByWebhookCode(providerCode, webhookCode);
    if (!row) return undefined;
    return { id: row.id, providerCode: row.providerCode };
  }

  // Removes the guarded account, refused while a level still ships with it. Its webhook code is free again, so an
  // account added with that code gets the URL the provider already holds
  async delete(existing: LogisticsProviderAccountDetail): Promise<SuccessResponseDto> {
    if (existing.assignmentCount > 0) {
      const count = existing.assignmentCount;
      throw new ConflictException({
        label: 'Account In Use',
        detail: `${pluralize('level', count, true)} ${count === 1 ? 'ships' : 'ship'} with this account. Pick another account there first.`,
      });
    }
    await this.accountRepository.delete(existing.id);

    this.logger.log(`Deleted logistics provider account ${existing.id}`);
    return { success: true, message: `${existing.label} removed successfully.` };
  }

  // The credential set a provider is asked to verify — the submitted fields validated for the provider
  prepareCredentials(providerCode: string, credentials: Record<string, string>): Record<string, string> {
    return this.validateCredentials(providerCode, credentials);
  }

  // Decrypts an account's stored credentials for one call to the logistics service; they never reach a response
  decryptCredentials(row: LogisticsProviderAccount): Record<string, string> {
    return JSON.parse(this.crypto.decrypt(row.credentials)) as Record<string, string>;
  }

  // Records that the provider accepted the guarded account's stored credentials
  async markVerified(
    existing: LogisticsProviderAccountDetail,
  ): Promise<LogisticsProviderAccountVerificationResponseDto> {
    const verifiedAt = new Date();
    await this.accountRepository.update(existing.id, { verifiedAt });

    this.logger.log(`Verified logistics provider account ${existing.id}`);
    return {
      success: true,
      message: `${existing.label} verified successfully.`,
      data: { verifiedAt: verifiedAt.toISOString() },
    };
  }

  // Refuses a second account with the label or the webhook code at the provider, each on its field
  private async assertFree(
    candidate: { providerCode: string; label?: string; webhookCode?: string },
    excludeId?: string,
  ): Promise<void> {
    const { labelTaken, webhookCodeTaken } = await this.accountRepository.findConflicts(candidate, excludeId);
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

  // Checks the credential set matches the provider's field list exactly
  private validateCredentials(providerCode: string, credentials: Record<string, string>): Record<string, string> {
    if (!isSupportedProvider(providerCode)) {
      throw new BadRequestException({
        label: 'Unsupported Provider',
        detail: `Supported providers are ${Object.keys(PROVIDER_CREDENTIAL_FIELDS).join(', ')}.`,
        errors: [{ field: 'providerCode', message: 'Unsupported provider' }],
      });
    }

    const expected: readonly string[] = PROVIDER_CREDENTIAL_FIELDS[providerCode].fields;
    const clean: Record<string, string> = {};
    const errors: { field: string; message: string }[] = [];

    for (const field of expected) {
      const value = credentials[field];
      if (typeof value !== 'string' || value.trim() === '') {
        errors.push({ field: `credentials.${field}`, message: 'Required' });
      } else {
        clean[field] = value.trim();
      }
    }
    for (const field of Object.keys(credentials)) {
      if (!expected.includes(field))
        errors.push({ field: `credentials.${field}`, message: 'Not a field of this provider' });
    }

    if (errors.length > 0) {
      throw new BadRequestException({
        label: 'Invalid Credentials',
        detail: `${providerCode} needs exactly these fields: ${expected.join(', ')}.`,
        errors,
      });
    }

    return clean;
  }
}
