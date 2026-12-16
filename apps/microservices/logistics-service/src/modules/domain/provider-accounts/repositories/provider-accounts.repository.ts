import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, desc, eq, getColumns, inArray, ne, type SQL } from '@vritti/api-sdk/drizzle-orm';
import { type ProviderAccount, providerAccounts, providerAssignments } from '@/db/schema';

export type ProviderAccountDetail = ProviderAccount & { assignmentCount: number };

@Injectable()
export class ProviderAccountsDomainRepository extends PrimaryBaseRepository<typeof providerAccounts> {
  constructor(database: PrimaryDatabaseService) {
    super(database, providerAccounts);
  }

  // Returns one account with its assignment count
  async findDetailById(id: string): Promise<ProviderAccountDetail | undefined> {
    return this.findById<ProviderAccountDetail>(id, { select: this.detailSelection() });
  }

  // Returns one page of the accounts the caller may see with the total, newest first unless the caller sorts
  async findForTable(params: {
    where: SQL | undefined;
    orderBy: SQL[];
    limit: number;
    offset: number;
  }): Promise<{ result: ProviderAccountDetail[]; count: number }> {
    return this.findAllAndCount<ProviderAccountDetail>({
      select: this.detailSelection(),
      where: params.where,
      orderBy: params.orderBy.length > 0 ? params.orderBy : [desc(providerAccounts.createdAt)],
      limit: params.limit,
      offset: params.offset,
    });
  }

  // Returns every account RLS lets the caller see, grouped by provider and then by label
  async findAllDetails(): Promise<ProviderAccountDetail[]> {
    return this.findAllWithSelect<ProviderAccountDetail>({
      select: this.detailSelection(),
      orderBy: [asc(providerAccounts.providerCode), asc(providerAccounts.label)],
    });
  }

  // Returns the accounts with these ids that RLS lets the caller see
  async findByIds(ids: string[]): Promise<ProviderAccount[]> {
    if (ids.length === 0) return [];
    return this.findAllWithSelect<ProviderAccount>({ where: inArray(providerAccounts.id, ids) });
  }

  // Returns the provider's account the webhook code names; RLS keeps the lookup inside the organization
  async findByWebhookCode(providerCode: string, webhookCode: string): Promise<ProviderAccount | undefined> {
    return this.model.findFirst({ where: { providerCode, webhookCode } });
  }

  // Reports in one pass whether the provider already has an account with the label, and one with the webhook code
  async findConflicts(
    candidate: { providerCode: string; label?: string; webhookCode?: string },
    excludeId?: string,
  ): Promise<{ labelTaken: boolean; webhookCodeTaken: boolean }> {
    const sameProvider = and(
      eq(providerAccounts.providerCode, candidate.providerCode),
      excludeId ? ne(providerAccounts.id, excludeId) : undefined,
    );
    const [labelTaken, webhookCodeTaken] = await Promise.all([
      candidate.label === undefined
        ? false
        : this.exists(and(sameProvider, eq(providerAccounts.label, candidate.label)) as SQL),
      candidate.webhookCode === undefined
        ? false
        : this.exists(and(sameProvider, eq(providerAccounts.webhookCode, candidate.webhookCode)) as SQL),
    ]);
    return { labelTaken, webhookCodeTaken };
  }

  // Selects the account with how many levels ship with it, shared by every detail read
  private detailSelection() {
    return {
      ...getColumns(providerAccounts),
      assignmentCount: this.db.$count(
        providerAssignments,
        eq(providerAssignments.logisticsProviderAccountId, providerAccounts.id),
      ),
    };
  }
}
