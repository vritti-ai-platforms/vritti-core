import { randomUUID } from 'node:crypto';
import { Logger, type Type } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { DatabaseModule } from '@vritti/api-sdk/database';
import { ActivityModule, NatsActivityActorInterceptor } from '@vritti/platform/activity/server';
import { Client } from 'pg';
import { RlsInterceptor } from '@/common/interceptors/rls.interceptor';
import { configureApp } from '@/configure-app';
import { activities, activitySubjects } from '@/db/schema';
import { DB_SCHEMA } from '@/db/schema/commerce-schema';
import { relations } from '@/db/schema/relations';
import { applyWorkspaceContext } from '@/db/workspace-context';
import { OrgActivitiesModule } from '@/modules/organization/activities/activities.module';
import { countQueries } from './cost';
import { InProcessTransport } from './in-process-transport';
import { TestOrganization } from './organization';
import { APP_USER, ownerUrl, PASSWORD, TEMPLATE } from './postgres';

async function runAsOwner(statement: string): Promise<void> {
  const owner = new Client({ connectionString: ownerUrl('postgres') });
  await owner.connect();
  await owner.query(statement).finally(() => owner.end());
}

// Starts commerce's modules for a test file, on a database of its own, and stops them after its last test. Its APIs are
// called through the organizations it makes
export function startCommerce(...modules: Type[]): { newOrganization(): TestOrganization } {
  const database = `test_${randomUUID().replaceAll('-', '')}`;
  const transport = new InProcessTransport();
  let stop: () => Promise<void>;

  beforeAll(async () => {
    Logger.overrideLogger(false);
    await runAsOwner(`create database ${database} template ${TEMPLATE}`);
    const testingModule = await Test.createTestingModule({
      imports: [
        DatabaseModule.forServer({
          useFactory: () => ({
            primaryDb: {
              host: process.env.TEST_POSTGRES_HOST as string,
              port: Number(process.env.TEST_POSTGRES_PORT),
              username: APP_USER,
              password: PASSWORD,
              database,
              schema: DB_SCHEMA,
              sslMode: 'disable',
            },
            drizzleRelations: relations,
            applyRlsContext: applyWorkspaceContext,
          }),
        }),
        ActivityModule.forRoot({ table: activities, subjects: activitySubjects }),
        OrgActivitiesModule,
        ...modules,
      ],
      providers: [
        { provide: APP_INTERCEPTOR, useClass: RlsInterceptor },
        { provide: APP_INTERCEPTOR, useClass: NatsActivityActorInterceptor },
      ],
    }).compile();
    const app = testingModule.createNestMicroservice({ strategy: transport });
    configureApp(app);
    await app.listen();
    countQueries(app);
    stop = () => app.close();
  });

  afterAll(async () => {
    await stop();
    await runAsOwner(`drop database ${database} with (force)`);
  });

  return { newOrganization: () => new TestOrganization(transport, ownerUrl(database)) };
}
