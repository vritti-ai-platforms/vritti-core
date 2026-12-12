import { type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import { commerceSchema } from './commerce-schema';

// The workspaces core-server owns that commerce rows belong to, each by the column naming it
export const StructureOwnerValues = {
  SITE: 'SITE',
  LEGAL_ENTITY: 'LEGAL_ENTITY',
  PURCHASING_ORG: 'PURCHASING_ORG',
} as const;
export type StructureOwner = (typeof StructureOwnerValues)[keyof typeof StructureOwnerValues];

const OWNER_COLUMNS: Record<StructureOwner, string> = {
  SITE: 'site_id',
  LEGAL_ENTITY: 'legal_entity_id',
  PURCHASING_ORG: 'purchasing_organization_id',
};

// The tables still holding rows of a site, legal entity or purchasing organization of the request's organization, seen
// past row-level security (db/objects/05-structure-references.sql)
export function structureReferences(owner: StructureOwner, ownerId: string): SQL<string[]> {
  return sql<
    string[]
  >`${sql.identifier(commerceSchema.schemaName)}.structure_references(${OWNER_COLUMNS[owner]}, ${ownerId}::uuid)`;
}
