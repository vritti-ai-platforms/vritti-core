import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService, type RepositoryJoin } from '@vritti/api-sdk/database';
import { and, desc, eq, getColumns, gt, inArray, lte, or, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import { alias } from '@vritti/api-sdk/drizzle-pg-core';
import {
  type ExchangeRate,
  type ExchangeRateEntry,
  type ExchangeRateSettings,
  type ExchangeRateType,
  type ExchangeRateUsage,
  ExchangeRateUsageValues,
  exchangeRateSettings,
  exchangeRates,
  exchangeRateTypes,
  type NewExchangeRateSettings,
} from '@/db/schema';

export type ExchangeRateTypeRow = ExchangeRateType & {
  rateCount: number;
  usedByPurchasing: boolean;
  usedBySales: boolean;
  usedByInvoices: boolean;
  usedByCustoms: boolean;
};

export type ExchangeRateRow = ExchangeRate & { rateTypeName: string; isInForce: boolean };

const laterRates = alias(exchangeRates, 'later_rates');

@Injectable()
export class ExchangeRateTypesDomainRepository extends PrimaryBaseRepository<typeof exchangeRateTypes> {
  constructor(database: PrimaryDatabaseService) {
    super(database, exchangeRateTypes);
  }

  // One page of rate types, each with how many rates it has and which documents convert at it
  findForTable(options: {
    where?: SQL;
    orderBy: SQL[];
    limit: number;
    offset: number;
  }): Promise<{ result: ExchangeRateTypeRow[]; count: number }> {
    return this.findAllAndCount<ExchangeRateTypeRow>({ select: this.selection(), joins: this.joins(), ...options });
  }

  // A rate type with how many rates it has and which documents convert at it
  findDetail(id: string): Promise<ExchangeRateTypeRow | undefined> {
    return this.findById<ExchangeRateTypeRow>(id, { select: this.selection(), joins: this.joins() });
  }

  // Whether another rate type of the organization has the code, or the name whatever its case
  isTaken(code: string, name: string, exceptId?: string): Promise<boolean> {
    return this.exists(
      and(
        or(eq(exchangeRateTypes.code, code), sql`lower(${exchangeRateTypes.name}) = lower(${name})`),
        exceptId ? sql`${exchangeRateTypes.id} <> ${exceptId}` : undefined,
      ) as SQL,
    );
  }

  // The organization's settings: the rate type each kind of document converts at
  async findSettings(): Promise<ExchangeRateSettings | undefined> {
    const [settings] = await this.db.select().from(exchangeRateSettings).limit(1);
    return settings;
  }

  // Sets the rate type each kind of document converts at
  async saveSettings(values: Omit<NewExchangeRateSettings, 'organizationId'>): Promise<void> {
    await this.db
      .insert(exchangeRateSettings)
      .values(values)
      .onConflictDoUpdate({ target: exchangeRateSettings.organizationId, set: values });
  }

  // Forgets which rate type documents convert at, before the organization's last rate type goes
  async deleteSettings(): Promise<void> {
    await this.db.delete(exchangeRateSettings);
  }

  // The rate type a kind of document converts at, with how its rates are read
  async findForUsage(usage: ExchangeRateUsage): Promise<ExchangeRateType | undefined> {
    const column = {
      [ExchangeRateUsageValues.PURCHASING]: exchangeRateSettings.purchasingRateTypeId,
      [ExchangeRateUsageValues.SALES]: exchangeRateSettings.salesRateTypeId,
      [ExchangeRateUsageValues.INVOICE]: exchangeRateSettings.invoiceRateTypeId,
      [ExchangeRateUsageValues.CUSTOMS]: exchangeRateSettings.customsRateTypeId,
    }[usage];
    const [type] = await this.db
      .select(getColumns(exchangeRateTypes))
      .from(exchangeRateSettings)
      .innerJoin(exchangeRateTypes, eq(exchangeRateTypes.id, column))
      .limit(1);
    return type;
  }

  private selection() {
    return {
      ...getColumns(exchangeRateTypes),
      rateCount: this.db.$count(exchangeRates, eq(exchangeRates.rateTypeId, exchangeRateTypes.id)),
      usedByPurchasing: sql<boolean>`coalesce(${exchangeRateSettings.purchasingRateTypeId} = ${exchangeRateTypes.id}, false)`,
      usedBySales: sql<boolean>`coalesce(${exchangeRateSettings.salesRateTypeId} = ${exchangeRateTypes.id}, false)`,
      usedByInvoices: sql<boolean>`coalesce(${exchangeRateSettings.invoiceRateTypeId} = ${exchangeRateTypes.id}, false)`,
      usedByCustoms: sql<boolean>`coalesce(${exchangeRateSettings.customsRateTypeId} = ${exchangeRateTypes.id}, false)`,
    };
  }

  private joins(): RepositoryJoin[] {
    return [
      { table: exchangeRateSettings, on: eq(exchangeRateSettings.organizationId, exchangeRateTypes.organizationId) },
    ];
  }
}

@Injectable()
export class ExchangeRatesDomainRepository extends PrimaryBaseRepository<typeof exchangeRates> {
  constructor(database: PrimaryDatabaseService) {
    super(database, exchangeRates);
  }

  // One page of rates, each with its type's name and whether it is the one in force on the day
  findForTable(
    today: string,
    options: { where?: SQL; orderBy: SQL[]; limit: number; offset: number },
  ): Promise<{ result: ExchangeRateRow[]; count: number }> {
    const superseded = this.db
      .select({ id: laterRates.id })
      .from(laterRates)
      .where(
        and(
          eq(laterRates.rateTypeId, exchangeRates.rateTypeId),
          eq(laterRates.fromCurrencyCode, exchangeRates.fromCurrencyCode),
          eq(laterRates.toCurrencyCode, exchangeRates.toCurrencyCode),
          gt(laterRates.validFrom, exchangeRates.validFrom),
          lte(laterRates.validFrom, today),
        ),
      );
    return this.findAllAndCount<ExchangeRateRow>({
      select: {
        ...getColumns(exchangeRates),
        rateTypeName: exchangeRateTypes.name,
        isInForce: sql<boolean>`(${exchangeRates.validFrom} <= ${today}::date and not exists (${superseded}))`,
      },
      joins: [{ table: exchangeRateTypes, on: eq(exchangeRateTypes.id, exchangeRates.rateTypeId), type: 'inner' }],
      ...options,
    });
  }

  // Whether a rate type has a rate for the pair of currencies in the given direction
  hasPair(rateTypeId: string, fromCurrencyCode: string, toCurrencyCode: string): Promise<boolean> {
    return this.exists(
      and(
        eq(exchangeRates.rateTypeId, rateTypeId),
        eq(exchangeRates.fromCurrencyCode, fromCurrencyCode),
        eq(exchangeRates.toCurrencyCode, toCurrencyCode),
      ) as SQL,
    );
  }

  // Whether a rate type already has a rate for the pair starting that day
  startsOn(rate: Pick<ExchangeRate, 'rateTypeId' | 'fromCurrencyCode' | 'toCurrencyCode' | 'validFrom'>) {
    return this.exists(
      and(
        eq(exchangeRates.rateTypeId, rate.rateTypeId),
        eq(exchangeRates.fromCurrencyCode, rate.fromCurrencyCode),
        eq(exchangeRates.toCurrencyCode, rate.toCurrencyCode),
        eq(exchangeRates.validFrom, rate.validFrom),
      ) as SQL,
    );
  }

  // Whether any rate of a type is not against the given currency
  hasRateOutside(rateTypeId: string, currencyCode: string): Promise<boolean> {
    return this.exists(
      and(
        eq(exchangeRates.rateTypeId, rateTypeId),
        sql`${currencyCode} not in (${exchangeRates.fromCurrencyCode}, ${exchangeRates.toCurrencyCode})`,
      ) as SQL,
    );
  }

  // Whether a rate type holds a pair of currencies in both directions
  async hasBothDirections(rateTypeId: string): Promise<boolean> {
    const [row] = await this.db
      .select({ id: exchangeRates.id })
      .from(exchangeRates)
      .innerJoin(
        laterRates,
        and(
          eq(laterRates.rateTypeId, exchangeRates.rateTypeId),
          eq(laterRates.fromCurrencyCode, exchangeRates.toCurrencyCode),
          eq(laterRates.toCurrencyCode, exchangeRates.fromCurrencyCode),
        ),
      )
      .where(eq(exchangeRates.rateTypeId, rateTypeId))
      .limit(1);
    return row !== undefined;
  }

  // The rate in force on a day for each pair of currencies of a type that touches one of the given currencies: the
  // latest that has started
  findInForce(rateTypeId: string, currencyCodes: string[], onDate: string): Promise<ExchangeRateEntry[]> {
    return this.db
      .selectDistinctOn([exchangeRates.fromCurrencyCode, exchangeRates.toCurrencyCode], {
        fromCurrencyCode: exchangeRates.fromCurrencyCode,
        toCurrencyCode: exchangeRates.toCurrencyCode,
        fromUnits: exchangeRates.fromUnits,
        toUnits: exchangeRates.toUnits,
      })
      .from(exchangeRates)
      .where(
        and(
          eq(exchangeRates.rateTypeId, rateTypeId),
          lte(exchangeRates.validFrom, onDate),
          or(
            inArray(exchangeRates.fromCurrencyCode, currencyCodes),
            inArray(exchangeRates.toCurrencyCode, currencyCodes),
          ),
        ),
      )
      .orderBy(exchangeRates.fromCurrencyCode, exchangeRates.toCurrencyCode, desc(exchangeRates.validFrom));
  }
}
