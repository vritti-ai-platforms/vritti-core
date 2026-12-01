import type { LogisticsProviderAccountDto } from '@domain/logistics-provider-account/dto/entity/logistics-provider-account.dto';
import type { CreateLogisticsProviderAccountDto } from '@domain/logistics-provider-account/dto/request/create-logistics-provider-account.dto';
import type { UpdateLogisticsProviderAccountDto } from '@domain/logistics-provider-account/dto/request/update-logistics-provider-account.dto';
import type { LogisticsProviderAccountVerificationResponseDto } from '@domain/logistics-provider-account/dto/response/logistics-provider-account-verification-response.dto';
import type { LogisticsProviderAccountsPageResponseDto } from '@domain/logistics-provider-account/dto/response/logistics-provider-accounts-page-response.dto';
import type { LogisticsWebhookCheckStartedResponseDto } from '@domain/logistics-provider-account/dto/response/logistics-webhook-check-response.dto';
import { LogisticsProviderAccountDomainService } from '@domain/logistics-provider-account/services/logistics-provider-account.service';
import { Injectable } from '@nestjs/common';
import type { TablePageRequest } from '@vritti/api-sdk/data-table';
import { BadRequestException, ConflictException } from '@vritti/api-sdk/exceptions';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { LogisticsAccountModeValues } from '@/db/schema';
import { LogisticsProvidersGatewayService } from '@/modules/logistics-gateway/providers/services/logistics-providers-gateway.service';

// A row still referenced elsewhere: 23503 for a plain foreign key, 23001 for one declared ON DELETE RESTRICT — which is
// how logistics_provider_assignments points at its account
const PG_REFERENCED_ROW_CODES: ReadonlySet<string> = new Set(['23503', '23001']);

@Injectable()
export class LogisticsProviderAccountService {
  constructor(
    private readonly accountService: LogisticsProviderAccountDomainService,
    private readonly logisticsProvidersGatewayService: LogisticsProvidersGatewayService,
  ) {}

  // Lists the organization's accounts at every provider
  async list(): Promise<LogisticsProviderAccountDto[]> {
    return this.accountService.list();
  }

  // Resolves a table page from the page request cloud sends; RLS keeps it inside the organization
  async findForTablePage(page: TablePageRequest): Promise<LogisticsProviderAccountsPageResponseDto> {
    return this.accountService.findForTable(page);
  }

  // Adds an account at a provider
  // The credentials are checked with the provider first; an account is saved only once they pass
  async create(
    orgId: string,
    dto: CreateLogisticsProviderAccountDto,
  ): Promise<CreateResponseDto<LogisticsProviderAccountDto>> {
    const credentialsVerifiedAt = await this.logisticsProvidersGatewayService.verifyCredentials(
      dto.providerCode,
      dto.mode,
      this.accountService.prepareCredentials(dto.providerCode, dto.credentials),
    );
    return this.accountService.create(orgId, dto, credentialsVerifiedAt);
  }

  // Changes an account after the one guard read. New credentials, or the saved ones on a new mode, are checked with
  // the provider first; a change of label or webhook secret alone needs no check
  async update(id: string, dto: UpdateLogisticsProviderAccountDto): Promise<SuccessResponseDto> {
    const existing = await this.accountService.requireById(id);
    const modeChanged = dto.mode !== undefined && dto.mode !== existing.mode;
    if (dto.credentials === undefined && !modeChanged) return this.accountService.update(existing, dto);

    const credentials =
      dto.credentials !== undefined
        ? this.accountService.prepareCredentials(existing.providerCode, dto.credentials)
        : this.accountService.decryptCredentials(existing);
    const credentialsVerifiedAt = await this.logisticsProvidersGatewayService.verifyCredentials(
      existing.providerCode,
      dto.mode ?? existing.mode,
      credentials,
    );
    return this.accountService.update(existing, dto, credentialsVerifiedAt);
  }

  // Has the provider check an account's stored credentials
  async verify(id: string): Promise<LogisticsProviderAccountVerificationResponseDto> {
    const existing = await this.accountService.requireById(id);
    return this.logisticsProvidersGatewayService.verifyAccount(existing);
  }

  // Has the provider send a test update to an account's webhook, to check the URL registered there. Only on the
  // provider's test system: the test books a shipment, which on the live system would be a real one
  async startWebhookCheck(id: string): Promise<LogisticsWebhookCheckStartedResponseDto> {
    const existing = await this.accountService.requireById(id);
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
    return this.logisticsProvidersGatewayService.startWebhookCheck(existing);
  }

  // Removes an account after the one guard read
  async delete(id: string): Promise<SuccessResponseDto> {
    const existing = await this.accountService.requireById(id);
    try {
      return await this.accountService.delete(existing);
    } catch (error: unknown) {
      // A level that picked the account after the count was read still holds the foreign key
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

// Detects a Postgres foreign-key violation, however deep the driver wrapped it
function isForeignKeyViolation(error: unknown, depth = 0): boolean {
  if (!error || typeof error !== 'object' || depth > 5) return false;
  const candidate = error as { code?: unknown; cause?: unknown };
  if (typeof candidate.code === 'string' && PG_REFERENCED_ROW_CODES.has(candidate.code)) return true;
  return isForeignKeyViolation(candidate.cause, depth + 1);
}
