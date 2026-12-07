import path from 'node:path';
import { runMigrationsAndGrants } from '@vritti/api-sdk/migrate';
import { ensureWorkspaceRoles, grantWorkspaceRoles } from '@vritti/platform/tenancy/migrate';
import { DB_MIGRATION_SCHEMA, DB_SCHEMA } from './schema/commerce-schema';

// Release-phase one-shot: make the workspace roles the policies name, apply migrations as the owner, then grant the
// runtime role and the workspace roles
runMigrationsAndGrants({
  migrationsFolder: path.join(__dirname, 'migrations'),
  migrationsTable: '__drizzle_migrations_commerce',
  schema: DB_SCHEMA,
  migrationSchema: DB_MIGRATION_SCHEMA,
  objectsFolder: path.join(__dirname, 'objects'),
  beforeMigrate: ensureWorkspaceRoles,
  afterMigrate: grantWorkspaceRoles,
}).catch((error) => {
  console.error('[migrate] failed:', error);
  process.exit(1);
});
