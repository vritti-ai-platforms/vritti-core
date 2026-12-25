import { type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import { commerceSchema } from './commerce-schema';

// The workspaces core-server owns that commerce rows belong to, each by the column naming it
export const StructureOwnerValues = {
  SITE: 'SITE',
  LEGAL_ENTITY: 'LEGAL_ENTITY',
  PURCHASING_ORG: 'PURCHASING_ORG',
  SALES_ORG: 'SALES_ORG',
} as const;
export type StructureOwner = (typeof StructureOwnerValues)[keyof typeof StructureOwnerValues];

const OWNER_COLUMNS: Record<StructureOwner, string> = {
  SITE: 'site_id',
  LEGAL_ENTITY: 'legal_entity_id',
  PURCHASING_ORG: 'purchasing_organization_id',
  SALES_ORG: 'sales_organization_id',
};

// The tables still holding rows of a site, legal entity, purchasing or sales organization of the request's organization —
// with `within`, only rows that also hold that workspace — seen past row-level security
// (db/objects/05-structure-references.sql)
export function structureReferences(
  owner: StructureOwner,
  ownerId: string,
  within: { owner: StructureOwner; ownerId: string } | undefined,
): SQL<string[]> {
  const schema = sql.identifier(commerceSchema.schemaName);
  if (!within) return sql<string[]>`${schema}.structure_references(${OWNER_COLUMNS[owner]}, ${ownerId}::uuid)`;
  return sql<
    string[]
  >`${schema}.structure_references(${OWNER_COLUMNS[owner]}, ${ownerId}::uuid, ${OWNER_COLUMNS[within.owner]}, ${within.ownerId}::uuid)`;
}
