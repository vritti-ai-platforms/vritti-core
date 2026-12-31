import path from 'node:path';
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { runMigrationsAndGrants } from '@vritti/api-sdk/migrate';
import { ensureWorkspaceRoles, grantWorkspaceRoles } from '@vritti/platform/tenancy/migrate';
import { Client } from 'pg';
import { DB_MIGRATION_SCHEMA, DB_SCHEMA } from '../src/db/schema/commerce-schema';
import { APP_USER, OWNER, ownerUrl, PASSWORD, TEMPLATE } from './postgres';

declare global {
  var testPostgres: StartedPostgreSqlContainer | undefined;
}

// Starts one Postgres for the whole run and applies every migration to the database each test file copies. Testcontainers
// removes it even when the run is killed
export default async function startPostgres(): Promise<void> {
  const container = await new PostgreSqlContainer('postgres:18')
    .withDatabase(TEMPLATE)
    .withUsername(OWNER)
    .withPassword(PASSWORD)
    .withCommand(['postgres', '-c', 'fsync=off', '-c', 'synchronous_commit=off'])
    .start();
  globalThis.testPostgres = container;
  process.env.TEST_POSTGRES_HOST = container.getHost();
  process.env.TEST_POSTGRES_PORT = String(container.getPort());

  const owner = new Client({ connectionString: ownerUrl(TEMPLATE) });
  await owner.connect();
  await owner.query(`create role ${APP_USER} login password '${PASSWORD}'`);
  // Earlier migrations still name the retired site-group role
  await owner.query('create role vritti_ws_site_group nologin');
  await owner.end();

  process.env.PRIMARY_DB_DATABASE_DIRECT_URL = ownerUrl(TEMPLATE);
  process.env.PRIMARY_DB_USERNAME = APP_USER;
  process.env.PRIMARY_DB_SSL_MODE = 'disable';
  const db = path.join(__dirname, '../src/db');
  await runMigrationsAndGrants({
    migrationsFolder: path.join(db, 'migrations'),
    migrationsTable: '__drizzle_migrations_commerce',
    schema: DB_SCHEMA,
    migrationSchema: DB_MIGRATION_SCHEMA,
    objectsFolder: path.join(db, 'objects'),
    beforeMigrate: ensureWorkspaceRoles,
    afterMigrate: grantWorkspaceRoles,
  });
}
