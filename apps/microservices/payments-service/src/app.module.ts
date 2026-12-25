import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { CryptoModule } from '@vritti/api-sdk/crypto';
import { DatabaseModule, type DatabaseModuleOptions, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { JetStreamModule } from '@vritti/api-sdk/jetstream';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { DB_SCHEMA } from '@/db/schema/payments-schema';
import { relations } from '@/db/schema/relations';
import { RlsInterceptor } from './common/interceptors/rls.interceptor';
import { validate } from './config/env.validation';
import { InternalGatewaysModule } from './modules/internal/gateways/gateways.module';
import { InternalJobsModule } from './modules/internal/jobs/jobs.module';
import { InternalWebhooksModule } from './modules/internal/webhooks/webhooks.module';
import { OrgGatewayConfigsModule } from './modules/organization/gateway-configs/gateway-configs.module';
import { OrgPaymentIntentsModule } from './modules/organization/payment-intents/payment-intents.module';
import { OrgPayoutAccountsModule } from './modules/organization/payout-accounts/payout-accounts.module';
import { OrgPayoutChannelsModule } from './modules/organization/payout-channels/payout-channels.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
      validate,
    }),
    CryptoModule.forRoot(),
    DatabaseModule.forServer({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const options: DatabaseModuleOptions = {
          primaryDb: {
            host: config.getOrThrow<string>('PRIMARY_DB_HOST'),
            port: config.get<number>('PRIMARY_DB_PORT'),
            username: config.getOrThrow<string>('PRIMARY_DB_USERNAME'),
            password: config.getOrThrow<string>('PRIMARY_DB_PASSWORD'),
            database: config.getOrThrow<string>('PRIMARY_DB_DATABASE'),
            schema: DB_SCHEMA,
            sslMode: config.get<'require' | 'prefer' | 'disable' | 'no-verify'>('PRIMARY_DB_SSL_MODE'),
          },
          drizzleRelations: relations,
          maxConnections: 10,
          applyRlsContext: async (client, ctx) => {
            const r = ctx as NatsHeaders;
            // Only set the GUCs the workspace context carries — unset GUCs read as NULL in policies instead of failing uuid casts
            const parts = ["set_config('app.org_id', $1, true)"];
            const values: string[] = [r.orgId];
            if (r.siteId) {
              parts.push(`set_config('app.site_id', $${values.length + 1}, true)`);
              values.push(r.siteId);
              parts.push(`set_config('app.site_timezone', $${values.length + 1}, true)`);
              values.push(r.siteTimezone);
            }
            if (r.legalEntityId) {
              parts.push(`set_config('app.le_id', $${values.length + 1}, true)`);
              values.push(r.legalEntityId);
            }
            // A sales-org workspace: its legal entity comes in le_id, and the sales org's branch of every policy decides
            if (r.salesOrgId) {
              parts.push(`set_config('app.sales_org_id', $${values.length + 1}, true)`);
              values.push(r.salesOrgId);
            }
            await client.query(`SELECT ${parts.join(', ')}`, values);
          },
        };
        return options;
      },
    }),
    // JetStream — the outbox publishes to it and one durable consumer runs per @Consume handler; never switched off here
    JetStreamModule.forRootAsync({
      inject: [ConfigService, PrimaryDatabaseService],
      useFactory: (config: ConfigService, db: PrimaryDatabaseService) => ({
        service: 'payments',
        natsUrl: config.get<string>('NATS_URL', 'nats://localhost:4222'),
        // An event is not a NATS request, so no interceptor set the tenant — it comes off the envelope instead
        runInOrgContext: <T>(orgId: string, run: () => Promise<T>) => db.runWithRlsContext({ orgId }, run),
      }),
    }),
    OrgPaymentIntentsModule,
    OrgGatewayConfigsModule,
    OrgPayoutAccountsModule,
    OrgPayoutChannelsModule,
    InternalGatewaysModule,
    InternalWebhooksModule,
    InternalJobsModule,
  ],
  providers: [
    {
      provide: APP_INTERCEPTOR,
      useClass: RlsInterceptor,
    },
  ],
})
export class AppModule {}
