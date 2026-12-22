import { sql } from '@vritti/api-sdk/drizzle-orm';
import { index, jsonb, pgPolicy, timestamp, uuid } from '@vritti/api-sdk/drizzle-pg-core';
import type { ActivityChange } from '@vritti/platform/activity';
import { coreSchema } from './core-schema';
import { userProfileChangeTypeEnum } from './enums';
import { organizations } from './organizations';
import { users } from './users';

export const userProfileChanges = coreSchema.table(
  'user_profile_changes',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    type: userProfileChangeTypeEnum('type').notNull(),
    changes: jsonb('changes').$type<ActivityChange[]>().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_user_profile_changes_user').on(table.userId, table.id),
    pgPolicy('org_isolation', {
      for: 'all',
      using: sql`nullif(current_setting('app.org_id', true), '') is null or ${table.organizationId} = (select nullif(current_setting('app.org_id', true), '')::uuid)`,
    }),
    pgPolicy('append_only_update', { as: 'restrictive', for: 'update', using: sql`false` }),
    pgPolicy('append_only_delete', { as: 'restrictive', for: 'delete', using: sql`false` }),
  ],
);

export type UserProfileChange = typeof userProfileChanges.$inferSelect;
export type NewUserProfileChange = typeof userProfileChanges.$inferInsert;
