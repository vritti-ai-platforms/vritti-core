import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, eq, getColumns, isNull, ne, type SQL } from '@vritti/api-sdk/drizzle-orm';
import { type ImportTariff, importCharges, importTariffs, uom } from '@/db/schema';

export type ImportTariffRow = ImportTariff & {
  chargeName: string;
  countryCode: string;
  uomSymbol: string | null;
};

@Injectable()
export class ImportTariffsDomainRepository extends PrimaryBaseRepository<typeof importTariffs> {
  constructor(database: PrimaryDatabaseService) {
    super(database, importTariffs);
  }

  // Returns one page of tariffs with their charge, its country and the unit each is charged by
  findForTable(options: {
    where?: SQL;
    orderBy: SQL[];
    limit: number;
    offset: number;
  }): Promise<{ result: ImportTariffRow[]; count: number }> {
    return this.findAllAndCount<ImportTariffRow>({
      select: {
        ...getColumns(importTariffs),
        chargeName: importCharges.name,
        countryCode: importCharges.countryCode,
        uomSymbol: uom.symbol,
      },
      joins: [
        { table: importCharges, on: eq(importCharges.id, importTariffs.chargeId), type: 'inner' },
        { table: uom, on: eq(uom.id, importTariffs.uomId) },
      ],
      ...options,
    });
  }

  // Whether the charge has another tariff for the same goods starting the same day
  startsOn(
    tariff: Pick<ImportTariff, 'chargeId' | 'commodityCode' | 'originCountryCode' | 'validFrom'>,
    exceptId?: string,
  ): Promise<boolean> {
    return this.exists(
      and(
        eq(importTariffs.chargeId, tariff.chargeId),
        tariff.commodityCode === null
          ? isNull(importTariffs.commodityCode)
          : eq(importTariffs.commodityCode, tariff.commodityCode),
        tariff.originCountryCode === null
          ? isNull(importTariffs.originCountryCode)
          : eq(importTariffs.originCountryCode, tariff.originCountryCode),
        eq(importTariffs.validFrom, tariff.validFrom),
        exceptId ? ne(importTariffs.id, exceptId) : undefined,
      ) as SQL,
    );
  }

  // Whether the organization has the charge
  async hasCharge(chargeId: string): Promise<boolean> {
    return (await this.db.$count(importCharges, eq(importCharges.id, chargeId))) > 0;
  }

  // Whether the organization has the unit
  async hasUnit(uomId: string): Promise<boolean> {
    return (await this.db.$count(uom, eq(uom.id, uomId))) > 0;
  }
}
