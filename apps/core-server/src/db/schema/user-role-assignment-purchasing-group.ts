import { sql } from '@vritti/api-sdk/drizzle-orm';
import { timestamp, uniqueIndex, uuid } from '@vritti/api-sdk/drizzle-pg-core';
import { coreSchema } from './core-schema';
import { userRoleAssignments } from './user-role-assignment';

// The purchasing groups a purchasing-organization role assignment is limited to; none = every group. The group id is
// a commerce purchasing group, stored without a foreign key.
export const userRoleAssignmentPurchasingGroups = coreSchema.table(
  'user_role_assignment_purchasing_groups',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    roleAssignmentId: uuid('role_assignment_id')
      .notNull()
      .references(() => userRoleAssignments.id, { onDelete: 'cascade' }),
    purchasingGroupId: uuid('purchasing_group_id').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('user_role_assignment_purchasing_groups_unique').on(table.roleAssignmentId, table.purchasingGroupId),
  ],
);

export type UserRoleAssignmentPurchasingGroup = typeof userRoleAssignmentPurchasingGroups.$inferSelect;
export type NewUserRoleAssignmentPurchasingGroup = typeof userRoleAssignmentPurchasingGroups.$inferInsert;
