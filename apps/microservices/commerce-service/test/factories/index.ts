import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Client } from 'pg';
import {
  inventoryItems,
  inventoryItemUomConversions,
  type NewUom,
  type NewUomMeasure,
  properties,
  uom,
  uomMeasures,
} from '@/db/schema';

const codeOf = (name: string) => name.toLowerCase().replaceAll(' ', '-');

// Stores rows straight in an organization, past the rules of the APIs: what was there before, or what no API would make.
// Rows it needs around them are left out, as nothing checks what they point at
export class Factories {
  constructor(
    private readonly databaseUrl: string,
    private readonly organizationId: string,
  ) {}

  // A unit of the organization's own; a packing unit unless it is given a measure
  unit(unit: Pick<NewUom, 'name' | 'symbol'> & Partial<NewUom>) {
    return this.store(async (db) => {
      const [row] = await db
        .insert(uom)
        .values({ organizationId: this.organizationId, ...unit })
        .returning();
      return row;
    });
  }

  // A measure of the organization's own, or its row of a standard one, with no units
  measure(measure: Pick<NewUomMeasure, 'name'> & Partial<NewUomMeasure>) {
    return this.store(async (db) => {
      const [row] = await db
        .insert(uomMeasures)
        .values({ organizationId: this.organizationId, ...measure })
        .returning();
      return row;
    });
  }

  // An item stocked in a unit
  item({ name, uomId }: { name: string; uomId: string }) {
    return this.store(async (db) => {
      const [row] = await db
        .insert(inventoryItems)
        .values({
          organizationId: this.organizationId,
          name,
          sku: codeOf(name),
          type: 'RAW_MATERIAL',
          uomId,
          displayUomId: uomId,
          categoryId: this.organizationId,
          taxClassId: this.organizationId,
        })
        .returning();
      return row;
    });
  }

  // How many of a unit an item's stock unit comes to: `uomQty` of it = `primaryUomQty` of the stock unit
  itemConversion(conversion: { inventoryItemId: string; uomId: string; uomQty: number; primaryUomQty: number }) {
    return this.store((db) =>
      db.insert(inventoryItemUomConversions).values({ organizationId: this.organizationId, ...conversion }),
    );
  }

  // A number property in a measure
  numberProperty({ name, measureId }: { name: string; measureId: string }) {
    return this.store((db) =>
      db.insert(properties).values({
        organizationId: this.organizationId,
        code: codeOf(name),
        name,
        type: 'NUMBER',
        decimalPlaces: 2,
        measureId,
      }),
    );
  }

  private async store<T>(work: (db: NodePgDatabase) => Promise<T>): Promise<T> {
    const client = new Client({ connectionString: this.databaseUrl });
    await client.connect();
    try {
      await client.query('set session_replication_role = replica');
      return await work(drizzle({ client }));
    } finally {
      await client.end();
    }
  }
}
