import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, eq, getColumns, inArray, isNotNull, ne, or, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import { type SelectOptionsQueryDto, type SelectQueryResult, selectPageOptions } from '@vritti/api-sdk/select';
import {
  type NewPartyBankAccount,
  type NewPartyBankAccountHold,
  type PartyBankAccount,
  type PartyBankAccountHold,
  type PartyBankAccountHolderType,
  PartyBankAccountHolderTypeValues,
  parties,
  partyBankAccountHolds,
  partyBankAccounts,
} from '@/db/schema';

export type LegalEntityBankAccountRow = PartyBankAccount & { legalEntityId: string };

export interface PayoutHoldCounts {
  payoutAccounts: number;
  payoutChannels: number;
}

@Injectable()
export class PartyBankAccountsDomainRepository extends PrimaryBaseRepository<typeof partyBankAccounts> {
  constructor(database: PrimaryDatabaseService) {
    super(database, partyBankAccounts);
  }

  // Returns paginated bank accounts filtered by an already-built where clause
  findForTable(options: { where?: SQL; orderBy?: SQL[]; limit?: number; offset?: number }): Promise<{
    result: PartyBankAccount[];
    count: number;
  }> {
    return this.findAllAndCount({
      where: options.where,
      orderBy: options.orderBy,
      limit: options.limit,
      offset: options.offset,
    });
  }

  // Returns paginated accounts of legal entity parties with their legal entity, filtered by an already-built where clause
  findLegalEntityAccounts(options: {
    where?: SQL;
    orderBy: SQL[];
    limit: number;
    offset: number;
  }): Promise<{ result: LegalEntityBankAccountRow[]; count: number }> {
    return this.findAllAndCount<LegalEntityBankAccountRow>({
      select: this.legalEntitySelection(),
      joins: [this.legalEntityPartyJoin()],
      ...options,
    });
  }

  // Loads one account of a legal entity party, or undefined when it is another party's
  findLegalEntityAccountById(id: string): Promise<LegalEntityBankAccountRow | undefined> {
    return this.findById<LegalEntityBankAccountRow>(id, {
      select: this.legalEntitySelection(),
      joins: [this.legalEntityPartyJoin()],
    });
  }

  // Loads the listed accounts that belong to legal entity parties
  async findLegalEntityAccountsByIds(ids: string[]): Promise<LegalEntityBankAccountRow[]> {
    if (ids.length === 0) return [];
    const { result } = await this.findLegalEntityAccounts({
      where: inArray(partyBankAccounts.id, ids),
      orderBy: [],
      limit: ids.length,
      offset: 0,
    });
    return result;
  }

  // Returns the holds standing on an account
  findHolds(bankAccountId: string): Promise<PartyBankAccountHold[]> {
    return this.db.select().from(partyBankAccountHolds).where(eq(partyBankAccountHolds.bankAccountId, bankAccountId));
  }

  // Counts the payout accounts and payout channels holding any account of a party, in one query
  async countPayoutHoldsByParty(partyId: string): Promise<PayoutHoldCounts> {
    const heldBy = (holderType: PartyBankAccountHolderType) =>
      sql<number>`(count(*) filter (where ${partyBankAccountHolds.holderType} = ${holderType}))::int`;
    const [row] = await this.db
      .select({
        payoutAccounts: heldBy(PartyBankAccountHolderTypeValues.PAYOUT_ACCOUNT),
        payoutChannels: heldBy(PartyBankAccountHolderTypeValues.PAYOUT_CHANNEL),
      })
      .from(partyBankAccountHolds)
      .innerJoin(partyBankAccounts, eq(partyBankAccounts.id, partyBankAccountHolds.bankAccountId))
      .where(eq(partyBankAccounts.partyId, partyId));
    return row ?? { payoutAccounts: 0, payoutChannels: 0 };
  }

  // Puts a holder's one hold on an account, moving it there when the holder held another
  async upsertHold(hold: NewPartyBankAccountHold): Promise<void> {
    await this.db
      .insert(partyBankAccountHolds)
      .values(hold)
      .onConflictDoUpdate({
        target: [partyBankAccountHolds.holderType, partyBankAccountHolds.holderId],
        set: { bankAccountId: hold.bankAccountId, gatewayCode: hold.gatewayCode, updatedAt: new Date() },
      });
  }

  // Removes a holder's hold, if it has one
  async deleteHold(holderType: PartyBankAccountHolderType, holderId: string): Promise<void> {
    await this.db
      .delete(partyBankAccountHolds)
      .where(and(eq(partyBankAccountHolds.holderType, holderType), eq(partyBankAccountHolds.holderId, holderId)));
  }

  // Returns true when the owning party exists
  async partyExists(partyId: string): Promise<boolean> {
    const [row] = await this.db.select({ id: parties.id }).from(parties).where(eq(parties.id, partyId)).limit(1);
    return Boolean(row);
  }

  // Returns the party's account with this number or IBAN, other than the one excluded
  async findOnRecord(
    partyId: string,
    fields: Pick<NewPartyBankAccount, 'accountNumber' | 'iban'>,
    exceptId?: string,
  ): Promise<PartyBankAccount | undefined> {
    const matches = [
      fields.accountNumber ? eq(partyBankAccounts.accountNumber, fields.accountNumber) : undefined,
      fields.iban ? eq(partyBankAccounts.iban, fields.iban) : undefined,
    ];
    const [row] = await this.db
      .select()
      .from(partyBankAccounts)
      .where(
        and(
          eq(partyBankAccounts.partyId, partyId),
          or(...matches),
          exceptId ? ne(partyBankAccounts.id, exceptId) : undefined,
        ),
      )
      .limit(1);
    return row;
  }

  // Clears is_primary on all other bank accounts of a party before flipping a new one to primary
  async clearPrimaryForParty(partyId: string, exceptId?: string): Promise<void> {
    const where = exceptId
      ? and(eq(partyBankAccounts.partyId, partyId), ne(partyBankAccounts.id, exceptId))
      : eq(partyBankAccounts.partyId, partyId);
    await this.db.update(partyBankAccounts).set({ isPrimary: false }).where(where);
  }

  // Returns a party's active bank accounts as select options, primary first — account holder label, bank + masked number description
  findOptionsForSelect(partyId: string, query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    return this.findForSelect({
      ...selectPageOptions(query),
      value: { default: 'id', allowed: { id: partyBankAccounts.id } },
      label: { default: 'accountName', allowed: { accountName: partyBankAccounts.accountName } },
      description: {
        default: 'maskedAccount',
        allowed: {
          maskedAccount: sql`${partyBankAccounts.bankName} || ' ····' || right(${partyBankAccounts.accountNumber}, 4)`,
        },
      },
      additionals: {
        allowed: {
          isPrimary: partyBankAccounts.isPrimary,
          countryCode: partyBankAccounts.countryCode,
          currencyCode: partyBankAccounts.currencyCode,
          upiId: partyBankAccounts.upiId,
        },
      },
      searchKeys: ['accountName'],
      orderBy: {
        default: 'primary',
        allowed: {
          primary: [{ by: partyBankAccounts.isPrimary, direction: 'desc' }, partyBankAccounts.accountName],
          name: partyBankAccounts.accountName,
        },
      },
      where: { partyId, isActive: true },
    });
  }

  // Selects an account with its party's legal entity
  private legalEntitySelection() {
    return { ...getColumns(partyBankAccounts), legalEntityId: sql<string>`${parties.legalEntityId}` };
  }

  // Joins the owning party when it is a legal entity's
  private legalEntityPartyJoin() {
    return {
      table: parties,
      on: and(eq(parties.id, partyBankAccounts.partyId), isNotNull(parties.legalEntityId)),
      type: 'inner' as const,
    };
  }
}
