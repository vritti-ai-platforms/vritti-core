import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, eq, inArray } from '@vritti/api-sdk/drizzle-orm';
import { type ImportRuleSet, importChargeBases, importCharges, importTariffs, importValueRules } from '@/db/schema';

@Injectable()
export class ImportRuleSetsDomainRepository extends PrimaryBaseRepository<typeof importCharges> {
  constructor(database: PrimaryDatabaseService) {
    super(database, importCharges);
  }

  // Returns how a country works out its customs value and import charges: its rule, its active charges and their tariffs
  async findOfCountry(countryCode: string): Promise<ImportRuleSet> {
    const [valueRule] = await this.db
      .select()
      .from(importValueRules)
      .where(eq(importValueRules.countryCode, countryCode))
      .limit(1);
    const charges = await this.db
      .select()
      .from(importCharges)
      .where(and(eq(importCharges.countryCode, countryCode), eq(importCharges.isActive, true)))
      .orderBy(asc(importCharges.sequence));
    if (charges.length === 0) return { valueRule: valueRule ?? null, charges: [], tariffs: [] };
    const chargeIds = charges.map((charge) => charge.id);
    const bases = await this.db
      .select({ chargeId: importChargeBases.chargeId, baseChargeId: importChargeBases.baseChargeId })
      .from(importChargeBases)
      .where(and(inArray(importChargeBases.chargeId, chargeIds), inArray(importChargeBases.baseChargeId, chargeIds)));
    const tariffs = await this.db.select().from(importTariffs).where(inArray(importTariffs.chargeId, chargeIds));
    return {
      valueRule: valueRule ?? null,
      charges: charges.map((charge) => ({
        ...charge,
        baseChargeIds: bases.filter((base) => base.chargeId === charge.id).map((base) => base.baseChargeId),
      })),
      tariffs,
    };
  }
}
