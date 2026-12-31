import type { ChildProcess } from 'node:child_process';
import { createServer } from 'node:net';
import path from 'node:path';
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { generateEd25519KeyPair, signDocument } from '@vritti/api-sdk/crypto';
import { runMigrationsAndGrants } from '@vritti/api-sdk/migrate';
import { ensureWorkspaceRoles, grantWorkspaceRoles } from '@vritti/platform/tenancy/migrate';
import { Client } from 'pg';
import { GenericContainer, type StartedTestContainer, Wait } from 'testcontainers';
import { testCatalog } from './catalog';
import { compile, logOf, run, waitFor } from './servers';

const CORE = 'apps/core-server';
const COMMERCE = 'apps/microservices/commerce-service';
const APP_USER = 'vritti_app';
const PASSWORD = 'test';
const SECRET = 'a-secret-only-the-tests-use-0123456789';

export interface Stack {
  postgres: StartedPostgreSqlContainer;
  nats: StartedTestContainer;
  redis: StartedTestContainer;
  servers: ChildProcess[];
}

declare global {
  var testStack: Partial<Stack> | undefined;
}

const freePort = () =>
  new Promise<number>((resolve, reject) => {
    const server = createServer().once('error', reject);
    server.listen(0, () => {
      const { port } = server.address() as { port: number };
      server.close(() => resolve(port));
    });
  });

async function migrate(url: string, app: string, service: 'core' | 'commerce'): Promise<void> {
  process.env.PRIMARY_DB_DATABASE_DIRECT_URL = url;
  process.env.PRIMARY_DB_USERNAME = APP_USER;
  process.env.PRIMARY_DB_SSL_MODE = 'disable';
  const db = path.join(__dirname, '../../../..', app, 'src/db');
  await runMigrationsAndGrants({
    migrationsFolder: path.join(db, 'migrations'),
    migrationsTable: `__drizzle_migrations_${service}`,
    schema: service,
    migrationSchema: `${service}_migrations`,
    ...(service === 'commerce' && {
      objectsFolder: path.join(db, 'objects'),
      beforeMigrate: ensureWorkspaceRoles,
      afterMigrate: grantWorkspaceRoles,
    }),
  });
}

// Starts what a request passes through: core-server, NATS, commerce, their databases and Redis, all of it only for this run
export default async function startStack(): Promise<void> {
  const stack: Partial<Stack> = { servers: [] };
  globalThis.testStack = stack;
  const [postgres, nats, redis, core, commerce, port] = await Promise.all([
    new PostgreSqlContainer('postgres:18')
      .withDatabase('core')
      .withUsername('postgres')
      .withPassword(PASSWORD)
      .withCommand(['postgres', '-c', 'fsync=off', '-c', 'synchronous_commit=off'])
      .start(),
    new GenericContainer('nats:2')
      .withCommand(['-js'])
      .withExposedPorts(4222)
      .withWaitStrategy(Wait.forLogMessage(/Server is ready/))
      .start(),
    new GenericContainer('redis:8-alpine')
      .withExposedPorts(6379)
      .withWaitStrategy(Wait.forLogMessage(/Ready to accept connections/))
      .start(),
    Promise.resolve().then(() => compile(CORE)),
    Promise.resolve().then(() => compile(COMMERCE)),
    freePort(),
  ]);
  Object.assign(stack, { postgres, nats, redis });

  const urlOf = (database: string) =>
    `postgres://postgres:${PASSWORD}@${postgres.getHost()}:${postgres.getPort()}/${database}`;
  const owner = new Client({ connectionString: urlOf('core') });
  await owner.connect();
  await owner.query('create database commerce');
  await owner.query(`create role ${APP_USER} login password '${PASSWORD}'`);
  await owner.query('create role vritti_ws_site_group nologin');
  await migrate(urlOf('core'), CORE, 'core');
  await migrate(urlOf('commerce'), COMMERCE, 'commerce');

  const license = generateEd25519KeyPair();
  const { snapshot, hash } = testCatalog();
  const payload = { deploymentId: 'test', version: '1.0.0', hash, snapshot, issuedAt: new Date(0).toISOString() };
  await owner.query('insert into core.catalogs(version, hash, license, is_active) values ($1, $2, $3, true)', [
    payload.version,
    hash,
    JSON.stringify(signDocument(payload, license.privateKey)),
  ]);
  await owner.end();

  const natsUrl = `nats://${nats.getHost()}:${nats.getMappedPort(4222)}`;
  const envOf = (app: string, database: string) => ({
    NODE_ENV: 'test',
    APP_NAME: app,
    NATS_URL: natsUrl,
    PRIMARY_DB_HOST: postgres.getHost(),
    PRIMARY_DB_PORT: String(postgres.getPort()),
    PRIMARY_DB_USERNAME: APP_USER,
    PRIMARY_DB_PASSWORD: PASSWORD,
    PRIMARY_DB_DATABASE: database,
    PRIMARY_DB_SSL_MODE: 'disable',
    PRIMARY_DB_DATABASE_DIRECT_URL: urlOf(database),
  });
  const commerceServer = run(commerce, envOf('commerce', 'commerce'));
  const coreServer = run(core, {
    ...envOf('core', 'core'),
    PORT: String(port),
    USE_HTTPS: 'false',
    LOG_PROVIDER: 'default',
    LOG_LEVEL: 'debug',
    LOG_FORMAT: 'text',
    LOG_TO_FILE: 'false',
    LOG_FILE_PATH: 'logs',
    LOG_MAX_FILES: '1d',
    MASK_PII: 'false',
    COOKIE_SECRET: SECRET,
    HMAC_KEY: SECRET,
    ENCRYPTION_KEY: SECRET,
    JWT_SECRET: SECRET,
    ACCESS_TOKEN_EXPIRY: '15m',
    REFRESH_TOKEN_EXPIRY: '30d',
    REFRESH_COOKIE_NAME: 'refresh',
    OTP_EXPIRY: '5m',
    OTP_MAX_ATTEMPTS: '5',
    LICENSE_PUBLIC_KEY: license.publicKey,
    AGENT_PUBLIC_KEY: license.publicKey,
    DEPLOYMENT_ID: 'test',
    REDIS_URL: `redis://${redis.getHost()}:${redis.getMappedPort(6379)}`,
    CACHE_DRIVER: 'lru',
    // Never a real key: no test sends an email
    BREVO_API_KEY: 'test',
    SENDER_EMAIL: 'test@vritti.test',
    SENDER_NAME: 'Test',
    META_CLIENT_ID: 'test',
    META_CLIENT_SECRET: 'test',
    WHATSAPP_VERIFY_TOKEN: 'test',
    BASE_DOMAIN: 'vritti.test',
    MEDIA_MAX_FILE_SIZE_MB: '5',
    MEDIA_STORAGE_PROVIDER: 'r2',
    MEDIA_SIGNED_URL_EXPIRY: '300',
  });
  stack.servers = [commerceServer, coreServer];

  const url = `http://127.0.0.1:${port}`;
  await Promise.all([
    waitFor('core-server', coreServer, async () => (await fetch(`${url}/csrf/token`)).ok),
    waitFor('commerce', commerceServer, async () => logOf(commerce).includes('listening on NATS')),
  ]);
  process.env.E2E_URL = url;
  process.env.E2E_CORE_DB = urlOf('core');
}
