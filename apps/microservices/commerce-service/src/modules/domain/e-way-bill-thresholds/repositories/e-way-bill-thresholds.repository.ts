import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { eq, getColumns, type SQL } from '@vritti/api-sdk/drizzle-orm';
import { type EWayBillThreshold, eWayBillThresholds, taxJurisdictions } from '@/db/schema';

export type EWayBillThresholdRow = EWayBillThreshold & { jurisdictionName: string };

@Injectable()
export class EWayBillThresholdsDomainRepository extends PrimaryBaseRepository<typeof eWayBillThresholds> {
  constructor(database: PrimaryDatabaseService) {
    super(database, eWayBillThresholds);
  }

  // Returns one page of the thresholds with their states' names
  findForTable(options: {
    where?: SQL;
    orderBy: SQL[];
    limit: number;
    offset: number;
  }): Promise<{ result: EWayBillThresholdRow[]; count: number }> {
    return this.findAllAndCount<EWayBillThresholdRow>({
      select: { ...getColumns(eWayBillThresholds), jurisdictionName: taxJurisdictions.name },
      joins: [
        { table: taxJurisdictions, on: eq(taxJurisdictions.id, eWayBillThresholds.jurisdictionId), type: 'inner' },
      ],
      ...options,
    });
  }

  // Returns the state's own threshold, if it has one
  findByJurisdiction(jurisdictionId: string): Promise<EWayBillThreshold | undefined> {
    return this.model.findFirst({ where: { jurisdictionId } });
  }

  // Whether the tax jurisdiction exists
  jurisdictionExists(jurisdictionId: string): Promise<boolean> {
    return this.db.$count(taxJurisdictions, eq(taxJurisdictions.id, jurisdictionId)).then((count) => count > 0);
  }
}
