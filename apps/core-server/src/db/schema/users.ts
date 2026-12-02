import { sql } from '@vritti/api-sdk/drizzle-orm';
import { boolean, pgPolicy, text, timestamp, uniqueIndex, uuid, varchar } from '@vritti/api-sdk/drizzle-pg-core';
import { coreSchema } from './core-schema';
import { userStatusEnum } from './enums';
import { organizations } from './organizations';

export const users = coreSchema.table(
  'users',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    email: varchar('email', { length: 255 }).notNull(),
    passwordHash: text('password_hash'),
    fullName: varchar('full_name', { length: 255 }).notNull(),
    displayName: varchar('display_name', { length: 255 }).notNull(),
    status: userStatusEnum('status').notNull().default('PENDING'),
    isActive: boolean('is_active').notNull().default(true),
    phone: varchar('phone', { length: 20 }),
    phoneCountry: varchar('phone_country', { length: 5 }),
    locale: varchar('locale', { length: 10 }).notNull(),
    timezone: varchar('timezone', { length: 50 }).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
    lastLoginAt: timestamp('last_login_at'),
  },
  (table) => [
    uniqueIndex('users_email_org_unique').on(table.email, table.organizationId),
    // Read before sign-in too: with an org context (every session request) only that org's users; without one (login,
    // password reset, token refresh, the org-by-email lookup) every user, as those reads need
    pgPolicy('org_isolation', {
      for: 'all',
      using: sql`nullif(current_setting('app.org_id', true), '') is null or ${table.organizationId} = (select nullif(current_setting('app.org_id', true), '')::uuid)`,
    }),
  ],
);

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
