import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { asc, eq, sql } from '@vritti/api-sdk/drizzle-orm';
import { type NewPropertyAllowedNumber, propertyAllowedNumbers, uom } from '@/db/schema';
import type { PropertyAllowedNumberSource } from '../dto/entity/property.dto';

@Injectable()
export class PropertyAllowedNumbersDomainRepository extends PrimaryBaseRepository<typeof propertyAllowedNumbers> {
  constructor(database: PrimaryDatabaseService) {
    super(database, propertyAllowedNumbers);
  }

  // Returns the numbers a property offers, smallest first, each with its unit's symbol
  findOfProperty(propertyId: string): Promise<PropertyAllowedNumberSource[]> {
    return this.db
      .select({
        id: propertyAllowedNumbers.id,
        uomId: propertyAllowedNumbers.uomId,
        numberValue: sql<string>`trim_scale(${propertyAllowedNumbers.numberValue})::text`,
        baseNumberValue: sql<string>`trim_scale(${propertyAllowedNumbers.baseNumberValue})::text`,
        uomSymbol: uom.symbol,
      })
      .from(propertyAllowedNumbers)
      .leftJoin(uom, eq(uom.id, propertyAllowedNumbers.uomId))
      .where(eq(propertyAllowedNumbers.propertyId, propertyId))
      .orderBy(asc(propertyAllowedNumbers.baseNumberValue), asc(uom.symbol));
  }

  // Replaces the numbers a property offers
  async replaceOfProperty(propertyId: string, rows: NewPropertyAllowedNumber[]): Promise<void> {
    await this.db.delete(propertyAllowedNumbers).where(eq(propertyAllowedNumbers.propertyId, propertyId));
    if (rows.length > 0) await this.db.insert(propertyAllowedNumbers).values(rows);
  }
}
