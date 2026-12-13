import { BankAccountHolderTypeValues } from '@commerce/legal-entity-parties/dto/request/bank-account-hold';
import type { LegalEntityBankAccountChanges } from '@commerce/legal-entity-parties/dto/request/legal-entity-bank-account-fields';
import { BankAccountImportOutcomeValues } from '@commerce/legal-entity-parties/dto/response/import-legal-entity-bank-account-response.dto';
import type { LegalEntityBankAccountResponseDto } from '@commerce/legal-entity-parties/dto/response/legal-entity-bank-account-response.dto';
import type { BankAccountScope } from '@domain/bank-account/bank-account-scope';
import type { CreateBankAccountDto } from '@domain/bank-account/dto/request/create-bank-account.dto';
import type { UpdateBankAccountDto } from '@domain/bank-account/dto/request/update-bank-account.dto';
import { BankAccountDomainRepository } from '@domain/bank-account/repositories/bank-account.repository';
import { LegalEntityDomainRepository } from '@domain/legal-entity/repositories/legal-entity.repository';
import { PayoutAccountDomainService } from '@domain/payout-account/services/payout-account.service';
import { PayoutChannelDomainService } from '@domain/payout-channel/services/payout-channel.service';
import { Injectable, Logger } from '@nestjs/common';
import { type TablePageRequest, TableStateService } from '@vritti/api-sdk/data-table';
import { BadRequestException, NotFoundException } from '@vritti/api-sdk/exceptions';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { BankAccount, LegalEntity } from '@/db/schema';
import { LegalEntityPartiesGatewayService } from '@/modules/commerce-gateway/org-api/legal-entity-parties/services/legal-entity-parties-gateway.service';
import type { CreateLeBankAccountDto } from '../dto/request/create-le-bank-account.dto';
import type { BankAccountResponseDto } from '../dto/response/bank-account-response.dto';
import type { BankAccountsPageResponseDto } from '../dto/response/bank-accounts-page-response.dto';
import type { BankAccountsTableResponseDto } from '../dto/response/bank-accounts-table-response.dto';
import type { MoveBankAccountsResponseDto, MovedBankAccountDto } from '../dto/response/move-bank-accounts-response.dto';

// Must equal the frontend useDataTable({ slug }) exactly, or the user's saved view is lost
const TABLE_SLUG = 'le-bank-accounts';

@Injectable()
export class BankAccountService {
  private readonly logger = new Logger(BankAccountService.name);

  constructor(
    private readonly legalEntityPartiesService: LegalEntityPartiesGatewayService,
    private readonly legalEntityRepository: LegalEntityDomainRepository,
    private readonly bankAccountRepository: BankAccountDomainRepository,
    private readonly payoutAccountService: PayoutAccountDomainService,
    private readonly payoutChannelService: PayoutChannelDomainService,
    private readonly tableStateService: TableStateService,
  ) {}

  // Creates a bank account for a named legal entity of the organization, in its country and currency
  async create(orgId: string, dto: CreateBankAccountDto): Promise<CreateResponseDto<BankAccountResponseDto>> {
    const legalEntity = await this.requireLegalEntityInOrg(orgId, dto.legalEntityId);
    return this.createFor(legalEntity, dto);
  }

  // Creates a bank account for the legal entity in context
  async createForContext(
    orgId: string,
    legalEntityId: string | undefined,
    dto: CreateLeBankAccountDto,
  ): Promise<CreateResponseDto<BankAccountResponseDto>> {
    const legalEntity = await this.requireLegalEntityInOrg(orgId, this.requireLegalEntity(legalEntityId));
    return this.createFor(legalEntity, dto);
  }

  // Updates a bank account, provided it sits in the caller's scope
  update(id: string, dto: UpdateBankAccountDto, scope: BankAccountScope): Promise<SuccessResponseDto> {
    const changes: LegalEntityBankAccountChanges = {
      ...(dto.accountHolderName !== undefined && { accountName: dto.accountHolderName }),
      ...(dto.accountNumber !== undefined && { accountNumber: dto.accountNumber }),
      ...(dto.ifscCode !== undefined && { bankCode: dto.ifscCode }),
      ...(dto.bankName !== undefined && { bankName: dto.bankName }),
      ...(dto.branchName !== undefined && { branchName: dto.branchName }),
    };
    return this.legalEntityPartiesService.updateBankAccount(id, changes, scope.legalEntityId);
  }

  // Copies every core bank account of the organization into its legal entity's party under the same id, then checks
  // each copy and holds it for the payouts that pay into it
  async moveToCommerce(orgId: string): Promise<MoveBankAccountsResponseDto> {
    const [accounts, legalEntities] = await Promise.all([
      this.bankAccountRepository.findByOrg(orgId),
      this.legalEntityRepository.findByOrg(orgId),
    ]);
    const legalEntityById = new Map(legalEntities.map((legalEntity) => [legalEntity.id, legalEntity]));

    const moved: MovedBankAccountDto[] = [];
    for (const account of accounts) {
      const legalEntity = legalEntityById.get(account.legalEntityId);
      if (!legalEntity) throw new NotFoundException(`Legal entity of bank account ${account.id} not found.`);
      moved.push(await this.moveAccount(account, legalEntity));
    }

    this.logger.log(`Moved ${moved.length} bank accounts of org ${orgId} into commerce`);
    return {
      bankAccounts: moved,
      total: moved.length,
      created: moved.filter((entry) => entry.outcome === BankAccountImportOutcomeValues.CREATED).length,
      existing: moved.filter((entry) => entry.outcome === BankAccountImportOutcomeValues.EXISTING).length,
      verified: moved.filter((entry) => entry.verified).length,
    };
  }

  // Returns a single bank account, provided it sits in the caller's scope
  async findById(id: string, scope: BankAccountScope): Promise<BankAccountResponseDto> {
    return toBankAccountResponse(await this.legalEntityPartiesService.findBankAccountById(id, scope.legalEntityId));
  }

  // The workspace table: the user's saved view, limited to the legal entity in context
  async findForTable(userId: string, legalEntityId: string | undefined): Promise<BankAccountsTableResponseDto> {
    const contextLegalEntityId = this.requireLegalEntity(legalEntityId);
    const { state, activeViewId } = await this.tableStateService.getTableState(userId, TABLE_SLUG);
    const { result, count } = await this.legalEntityPartiesService.findBankAccountsForTable(
      contextLegalEntityId,
      state,
    );
    return { result: result.map(toBankAccountResponse), count, state, activeViewId };
  }

  // Cloud's data table: it holds the view state and sends the page request; core resolves one legal entity's page
  async findForTablePage(legalEntityId: string, page: TablePageRequest): Promise<BankAccountsPageResponseDto> {
    const { result, count } = await this.legalEntityPartiesService.findBankAccountsForTable(legalEntityId, page);
    return { result: result.map(toBankAccountResponse), count };
  }

  // Lists the bank accounts of one legal entity
  async listByLegalEntity(legalEntityId: string | undefined): Promise<BankAccountResponseDto[]> {
    const accounts = await this.legalEntityPartiesService.listBankAccounts(this.requireLegalEntity(legalEntityId));
    return accounts.map(toBankAccountResponse);
  }

  // The tenant surface's scope: the legal entity from the x-le-id header, which every by-id route requires
  scopeForContext(legalEntityId: string | undefined): BankAccountScope {
    return { legalEntityId: this.requireLegalEntity(legalEntityId) };
  }

  // Deletes a bank account, provided it sits in the caller's scope; commerce refuses one a payout pays into
  delete(id: string, scope: BankAccountScope): Promise<SuccessResponseDto> {
    return this.legalEntityPartiesService.deleteBankAccount(id, scope.legalEntityId);
  }

  // Adds the account to the legal entity's party in commerce
  private async createFor(
    legalEntity: LegalEntity,
    dto: CreateLeBankAccountDto,
  ): Promise<CreateResponseDto<BankAccountResponseDto>> {
    const result = await this.legalEntityPartiesService.createBankAccount(legalEntity.id, {
      accountName: dto.accountHolderName,
      accountNumber: dto.accountNumber,
      bankCode: dto.ifscCode,
      bankName: dto.bankName,
      branchName: dto.branchName,
      countryCode: legalEntity.country,
      currencyCode: legalEntity.currencyCode,
    });
    return { success: result.success, message: result.message, data: toBankAccountResponse(result.data) };
  }

  // Copies one account into commerce, checks the copy and the payouts that reference it, and holds it for them
  private async moveAccount(account: BankAccount, legalEntity: LegalEntity): Promise<MovedBankAccountDto> {
    const { outcome, account: copy } = await this.legalEntityPartiesService.importBankAccount(
      account.id,
      legalEntity.id,
      {
        accountName: account.accountHolderName,
        accountNumber: account.accountNumber,
        bankCode: account.ifscCode,
        bankName: account.bankName,
        branchName: account.branchName,
        countryCode: legalEntity.country,
        currencyCode: legalEntity.currencyCode,
      },
    );
    const [payoutAccounts, payoutChannels] = await Promise.all([
      this.payoutAccountService.findByBankAccount(account.id),
      this.payoutChannelService.findByBankAccount(account.id),
    ]);
    const payouts = [...payoutAccounts, ...payoutChannels];
    const payoutsResolve =
      payouts.length === 0 ||
      (await this.resolvesForPayouts(
        account.id,
        payouts.map((payout) => payout.legalEntityId),
      ));

    let holdsPlaced = 0;
    if (payoutsResolve) {
      for (const payoutAccount of payoutAccounts) {
        await this.legalEntityPartiesService.placeHold({
          holderType: BankAccountHolderTypeValues.PAYOUT_ACCOUNT,
          holderId: payoutAccount.id,
          bankAccountId: account.id,
          legalEntityId: payoutAccount.legalEntityId,
          gatewayCode: payoutAccount.gatewayCode,
        });
        holdsPlaced += 1;
      }
      for (const payoutChannel of payoutChannels) {
        await this.legalEntityPartiesService.placeHold({
          holderType: BankAccountHolderTypeValues.PAYOUT_CHANNEL,
          holderId: payoutChannel.id,
          bankAccountId: account.id,
          legalEntityId: payoutChannel.legalEntityId,
        });
        holdsPlaced += 1;
      }
    }

    const numberMatches = sameIdentifier(copy.accountNumber, account.accountNumber);
    const ifscMatches = copy.bankCode !== null && sameIdentifier(copy.bankCode, account.ifscCode);
    return {
      bankAccountId: account.id,
      legalEntityId: legalEntity.id,
      outcome,
      numberMatches,
      ifscMatches,
      payoutAccounts: payoutAccounts.length,
      payoutChannels: payoutChannels.length,
      payoutsResolve,
      holdsPlaced,
      verified: numberMatches && ifscMatches && payoutsResolve,
    };
  }

  // Whether commerce offers the account for payouts (a refusal fails the move loudly), held by the legal entity every
  // payout referencing it pays
  private async resolvesForPayouts(bankAccountId: string, legalEntityIds: string[]): Promise<boolean> {
    const resolved = await this.legalEntityPartiesService.findBankAccountForPayout(bankAccountId);
    return legalEntityIds.every((legalEntityId) => legalEntityId === resolved.legalEntityId);
  }

  // Loads a legal entity, refused when it is missing or belongs to another organization
  private async requireLegalEntityInOrg(orgId: string, legalEntityId: string): Promise<LegalEntity> {
    const legalEntity = await this.legalEntityRepository.findById(legalEntityId);
    if (!legalEntity || legalEntity.organizationId !== orgId) {
      throw new BadRequestException({
        label: 'Invalid Legal Entity',
        detail: 'The legal entity does not exist or belongs to a different organization.',
        errors: [{ field: 'legalEntityId', message: 'Unknown legal entity' }],
      });
    }
    return legalEntity;
  }

  // The tenant surface reads the entity from the x-le-id header; without one there is nothing to scope to
  private requireLegalEntity(legalEntityId: string | undefined): string {
    if (!legalEntityId) throw new BadRequestException('A legal entity context is required.');
    return legalEntityId;
  }
}

// Shapes a legal entity's bank account from commerce as the bank account this surface has always returned
function toBankAccountResponse(account: LegalEntityBankAccountResponseDto): BankAccountResponseDto {
  return {
    id: account.id,
    legalEntityId: account.legalEntityId,
    accountHolderName: account.accountName,
    accountNumber: account.accountNumber,
    ifscCode: account.bankCode,
    bankName: account.bankName,
    branchName: account.branchName,
    createdAt: account.createdAt,
    updatedAt: account.updatedAt,
  };
}

// Compares two bank identifiers ignoring spaces and case
function sameIdentifier(left: string, right: string): boolean {
  const normalize = (value: string): string => value.replace(/\s+/g, '').toUpperCase();
  return normalize(left) === normalize(right);
}
