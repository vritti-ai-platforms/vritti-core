import { sql } from '@vritti/api-sdk/drizzle-orm';
import { boolean, check, pgPolicy, timestamp, unique, uuid } from '@vritti/api-sdk/drizzle-pg-core';
import { coreSchema } from './core-schema';
import { assignmentTypeEnum } from './enums';
import { legalEntities } from './legal-entity';
import { purchasingOrganizations } from './purchasing-organization';
import { roles } from './role';
import { salesOrganizations } from './sales-organization';
import { sites } from './site';
import { users } from './users';

export const userRoleAssignments = coreSchema.table(
  'user_role_assignments',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    roleId: uuid('role_id')
      .notNull()
      .references(() => roles.id, { onDelete: 'cascade' }),
    // Assignment target: at most one of siteId / legalEntityId / purchasingOrganizationId / salesOrganizationId; all
    // NULL = org-wide
    siteId: uuid('site_id').references(() => sites.id, { onDelete: 'cascade' }),
    legalEntityId: uuid('legal_entity_id').references(() => legalEntities.id, { onDelete: 'cascade' }),
    purchasingOrganizationId: uuid('purchasing_organization_id').references(() => purchasingOrganizations.id, {
      onDelete: 'cascade',
    }),
    salesOrganizationId: uuid('sales_organization_id').references(() => salesOrganizations.id, {
      onDelete: 'cascade',
    }),
    assignmentType: assignmentTypeEnum('assignment_type').notNull().default('DIRECT'),
    grantedBy: uuid('granted_by').references(() => users.id, { onDelete: 'set null' }),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    // At most one target column set — all NULL means the assignment is org-wide
    check(
      'user_role_assignments_single_target',
      sql`num_nonnulls(site_id, legal_entity_id, purchasing_organization_id, sales_organization_id) <= 1`,
    ),
    // One role per user per target (NULLS NOT DISTINCT so a user holds one org-wide role at most)
    unique('user_role_assignments_user_target_unique')
      .on(table.userId, table.siteId, table.legalEntityId, table.purchasingOrganizationId, table.salesOrganizationId)
      .nullsNotDistinct(),
    // An assignment belongs to its user's organization: visible and writable only while its user is (users org_isolation)
    pgPolicy('org_isolation', {
      for: 'all',
      using: sql`exists (select 1 from ${users} where ${users.id} = ${table.userId})`,
    }),
  ],
);

export type UserRoleAssignment = typeof userRoleAssignments.$inferSelect;
export type NewUserRoleAssignment = typeof userRoleAssignments.$inferInsert;
