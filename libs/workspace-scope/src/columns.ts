import { sql } from '@vritti/api-sdk/drizzle-orm';
import { type AnyPgColumn, uuid } from '@vritti/api-sdk/drizzle-pg-core';
import { LE_GUC, PURCHASING_ORG_GUC, SALES_ORG_GUC, SITE_GUC } from './settings';

export const WorkspaceScopeValues = {
  ORG: 'ORG',
  LE: 'LE',
  SITE: 'SITE',
} as const;
export type WorkspaceScope = (typeof WorkspaceScopeValues)[keyof typeof WorkspaceScopeValues];

// Names the workspace a row belongs to, narrowest column first
export const workspaceScopeOf = (row: { legalEntityId: string | null; siteId: string | null }): WorkspaceScope =>
  row.siteId ? WorkspaceScopeValues.SITE : row.legalEntityId ? WorkspaceScopeValues.LE : WorkspaceScopeValues.ORG;

// Declares the tenant column every table carries, defaulted from the request's organization
export const organizationIdColumn = () =>
  uuid('organization_id').notNull().default(sql.raw("cast(current_setting('app.org_id') as uuid)"));

// Declares the legal entity a row belongs to, defaulted from the request's legal entity
export const legalEntityIdColumn = () => uuid('legal_entity_id').default(sql.raw(LE_GUC));

// Declares the purchasing organization a row belongs to, defaulted from the request's purchasing organization
export const purchasingOrganizationIdColumn = () =>
  uuid('purchasing_organization_id').default(sql.raw(PURCHASING_ORG_GUC));

// Declares the sales organization a row belongs to, defaulted from the request's sales organization
export const salesOrganizationIdColumn = () => uuid('sales_organization_id').default(sql.raw(SALES_ORG_GUC));

// Declares the site a row belongs to, defaulted from the request's site
export const siteIdColumn = () => uuid('site_id').default(sql.raw(SITE_GUC));

// Declares the owner columns of a row the org, an LE or a site may own, stamped from the request's workspace
export const workspaceScopeColumns = () => ({
  legalEntityId: legalEntityIdColumn(),
  siteId: siteIdColumn(),
});

// Declares the owner columns of a site document, both always set
export const siteDocumentColumns = () => ({
  legalEntityId: legalEntityIdColumn().notNull(),
  siteId: siteIdColumn().notNull(),
});

// Keys an empty site as one value in a unique index, where NULLs would each count as distinct
export const siteStratum = (siteId: AnyPgColumn) =>
  sql`coalesce(${siteId}, '00000000-0000-0000-0000-000000000000'::uuid)`;
