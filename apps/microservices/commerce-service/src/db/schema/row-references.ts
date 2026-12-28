import { type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import { type AnyPgColumn, getTableConfig, type PgTable } from '@vritti/api-sdk/drizzle-pg-core';
import { commerceSchema } from './commerce-schema';

// Names a table as row_is_referenced takes it, schema-qualified
function qualifiedName(table: PgTable): string {
  const { schema, name } = getTableConfig(table);
  return `${schema}.${name}`;
}

// Whether any row of another table points at the row through a foreign key onto its table, seen past row-level security;
// references from the ignored tables don't count (db/objects/02-row-is-referenced.sql)
export function rowIsReferenced(
  table: PgTable,
  rowId: AnyPgColumn | SQL.Aliased | string,
  ignored: PgTable[] = [],
): SQL {
  const ignoredNames = sql.join(
    ignored.map((ignoredTable) => sql`${qualifiedName(ignoredTable)}`),
    sql`, `,
  );
  return sql`${sql.identifier(commerceSchema.schemaName)}.row_is_referenced(${qualifiedName(table)}::regclass, ${rowId}, array[${ignoredNames}]::regclass[])`;
}
