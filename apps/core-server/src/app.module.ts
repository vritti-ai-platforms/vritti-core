import { join } from 'node:path';
import { ApolloDriver, type ApolloDriverConfig } from '@nestjs/apollo';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { RouterModule } from '@nestjs/core';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { GraphQLModule } from '@nestjs/graphql';
import { AuthConfigModule, type TokenExpiryString } from '@vritti/api-sdk/auth';
import { CacheModule } from '@vritti/api-sdk/cache';
import { ContextStateModule } from '@vritti/api-sdk/context-state';
import { DataTableModule } from '@vritti/api-sdk/data-table';
import { DatabaseModule, type DatabaseModuleOptions, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { EmailModule } from '@vritti/api-sdk/email';
import { UnauthorizedException } from '@vritti/api-sdk/exceptions';
import { createGraphqlFormatError } from '@vritti/api-sdk/filters';
import { JetStreamModule } from '@vritti/api-sdk/jetstream';
import { getCorrelationContext, LoggerModule } from '@vritti/api-sdk/logger';
import { NatsClientModule } from '@vritti/api-sdk/nats';
import { RootModule } from '@vritti/api-sdk/root';
import { encodeSiteContexts, type NatsHeaders, workspaceNatsCodec } from '@vritti/platform/tenancy';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { LegalEntityContextModule } from '@/context/legal-entity-context/legal-entity-context.module';
import { LegalEntityContextResolverService } from '@/context/legal-entity-context/legal-entity-context-resolver.service';
import { PurchasingOrgContextModule } from '@/context/purchasing-org-context/purchasing-org-context.module';
import { PurchasingOrgContextResolverService } from '@/context/purchasing-org-context/purchasing-org-context-resolver.service';
import { SalesOrgContextModule } from '@/context/sales-org-context/sales-org-context.module';
import { SalesOrgContextResolverService } from '@/context/sales-org-context/sales-org-context-resolver.service';
import { SiteContextModule } from '@/context/site-context/site-context.module';
import { SiteContextResolverService } from '@/context/site-context/site-context-resolver.service';
import * as schema from '@/db/schema';
import { DB_SCHEMA } from '@/db/schema/core-schema';
import { relations } from '@/db/schema/relations';
import { MediaApiModule } from '@/modules/core-api/media/media-api.module';
import { OwnerNamesModule } from '@/owner-names/owner-names.module';
import { requestCaller } from '@/rbac/permission-caller';
import { RbacModule } from '@/rbac/rbac.module';
import { SecurityModule } from '@/security/security.module';
import { validate } from './config/env.validation';
import { AccountModule } from './modules/account/account.module';
import { CommerceAppGatewayModule } from './modules/commerce-gateway/commerce-app-gateway.module';
import { CommerceGatewayModule } from './modules/commerce-gateway/commerce-gateway.module';
import { CommunicationsAppGatewayModule } from './modules/communications-gateway/communications-app-gateway.module';
import { CommunicationsGatewayModule } from './modules/communications-gateway/communications-gateway.module';
import { WhatsappEmbeddedSignupBrokerModule } from './modules/communications-gateway/embedded-signup/whatsapp-embedded-signup-broker.module';
import { CommunicationsInternalModule } from './modules/communications-gateway/internal/communications-internal.module';
import { WhatsappWebhookModule } from './modules/communications-gateway/webhooks/whatsapp-webhook.module';
import { AppApiModule } from './modules/core-api/app/app-api.module';
import { AuthApiModule } from './modules/core-api/auth/auth.module';
import { CatalogApiModule } from './modules/core-api/catalog/catalog.module';
import { OrganizationApiModule } from './modules/core-api/organization/organization.module';
import { PlatformApiModule } from './modules/core-api/platform/platform.module';
import { CoreSelectApiModule } from './modules/core-api/select-api/select-api.module';
import { StructureApiModule } from './modules/core-api/structure/structure.module';
import { StructureAppGatewayModule } from './modules/core-api/structure/structure-app-gateway.module';
import { UserApiModule } from './modules/core-api/user/user.module';
import { UserPermissionsApiModule } from './modules/core-api/user-permissions/user-permissions.module';
import { AppDomainModule } from './modules/domain/app/app.module';
import { CatalogDomainModule } from './modules/domain/catalog/catalog.module';
import { LegalEntityDomainModule } from './modules/domain/legal-entity/legal-entity.module';
import { OrganizationDomainModule } from './modules/domain/organization/organization.module';
import { PurchasingOrganizationDomainModule } from './modules/domain/purchasing-organization/purchasing-organization.module';
import { SessionDomainModule } from './modules/domain/session/session.module';
import { SiteDomainModule } from './modules/domain/site/site.module';
import { UserDomainModule } from './modules/domain/user/user.module';
import { UserPermissionsDomainModule } from './modules/domain/user-permissions/user-permissions.module';
import { UserRoleDomainModule } from './modules/domain/user-role/user-role.module';
import { VerificationDomainModule } from './modules/domain/verification/verification.module';
import { GiteaGatewayModule } from './modules/gitea-gateway/gitea-gateway.module';
import { GiteaInternalModule } from './modules/gitea-gateway/internal/gitea-internal.module';
import { LogisticsAppGatewayModule } from './modules/logistics-gateway/logistics-app-gateway.module';
import { LogisticsWebhookModule } from './modules/logistics-gateway/webhooks/logistics-webhook.module';
import { CheckoutCallbackModule } from './modules/payments-gateway/checkout-callback/checkout-callback.module';
import { PaymentEventsModule } from './modules/payments-gateway/events/payment-events.module';
import { PaymentsAppGatewayModule } from './modules/payments-gateway/payments-app-gateway.module';
import { PaymentWebhookModule } from './modules/payments-gateway/webhooks/payment-webhook.module';
import { StorageInternalModule } from './modules/storage-internal/storage-internal.module';
import { AppRequestResolver } from './security/services/app-request.resolver';
import { CloudRequestResolver } from './security/services/cloud-request.resolver';

// Shared by both GraphQL registrations — only include/path/schema-file/introspection differ
const graphqlBaseOptions = {
  csrfPrevention: true,
  playground: false,
  context: (request: FastifyRequest, reply: FastifyReply) => ({ req: request, reply }),
  formatError: createGraphqlFormatError({
    isProduction: process.env.NODE_ENV === 'production',
    getTraceId: () => getCorrelationContext()?.correlationId,
  }),
};

@Module({
  imports: [
    // Global environment config with schema validation
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
      validate,
    }),
    // In-process event bus for real-time updates
    EventEmitterModule.forRoot(),
    // Structured application + HTTP request logging
    LoggerModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => {
        return {
          environment: configService.getOrThrow('NODE_ENV'),
          appName: configService.getOrThrow('APP_NAME'),
          provider: configService.getOrThrow('LOG_PROVIDER'),
          level: configService.getOrThrow('LOG_LEVEL'),
          format: configService.getOrThrow('LOG_FORMAT'),
          enableFileLogger: configService.getOrThrow('LOG_TO_FILE'),
          filePath: configService.getOrThrow('LOG_FILE_PATH'),
          maxFiles: configService.getOrThrow('LOG_MAX_FILES'),

          enableHttpLogger: true,
          httpLogger: {
            enableRequestLog: true,
            enableResponseLog: true,
            slowRequestThreshold: 3000,
          },
        };
      },
      inject: [ConfigService],
    }),
    // Two Apollo transports, two schemas, one process
    GraphQLModule.forRootAsync<ApolloDriverConfig>({
      driver: ApolloDriver,
      useFactory: () => ({
        ...graphqlBaseOptions,
        include: [
          CommerceAppGatewayModule,
          CommunicationsAppGatewayModule,
          StructureAppGatewayModule,
          PaymentsAppGatewayModule,
          LogisticsAppGatewayModule,
        ],
        autoSchemaFile: join(process.cwd(), 'src/schema.app.gql'),
        path: '/graphql',
        introspection: true,
      }),
    }),
    GraphQLModule.forRootAsync<ApolloDriverConfig>({
      driver: ApolloDriver,
      useFactory: () => ({
        ...graphqlBaseOptions,
        include: [CommerceGatewayModule, CoreSelectApiModule, StructureApiModule, AuthApiModule, AccountModule],
        autoSchemaFile: join(process.cwd(), 'src/schema.mobile.gql'),
        path: '/mobile-graphql',
        introspection: process.env.NODE_ENV !== 'production',
      }),
    }),
    // Drizzle/Postgres connection pool + RLS context hook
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
            // Narrow-context vars are empty when absent — RLS policies read them via nullif(..., '')
            const r = ctx as {
              orgId?: string;
              siteId?: string;
              purchasingOrganizationId?: string;
              legalEntityId?: string;
            };
            await client.query(
              "SELECT set_config('app.org_id', $1, true), set_config('app.site_id', $2, true), set_config('app.purchasing_org_id', $3, true), set_config('app.le_id', $4, true)",
              [r.orgId ?? '', r.siteId ?? '', r.purchasingOrganizationId ?? '', r.legalEntityId ?? ''],
            );
          },
        };
        return options;
      },
    }),
    // JWT auth + global VrittiAuthGuard (must load after DatabaseModule)
    AuthConfigModule.forRootAsync({
      imports: [SecurityModule],
      inject: [ConfigService, AppRequestResolver, CloudRequestResolver],
      useFactory: (
        config: ConfigService,
        appRequestResolver: AppRequestResolver,
        cloudRequestResolver: CloudRequestResolver,
      ) => ({
        tokenExpiry: {
          access: config.getOrThrow('ACCESS_TOKEN_EXPIRY') as TokenExpiryString,
          refresh: config.getOrThrow('REFRESH_TOKEN_EXPIRY') as TokenExpiryString,
        },
        cookie: {
          refreshCookieName: config.get('REFRESH_COOKIE_NAME', 'vritti_core_refresh'),
          refreshCookieSecure: config.get('NODE_ENV') === 'production',
          refreshCookieSameSite: 'strict' as const,
          refreshCookieDomain: config.get('BASE_DOMAIN'),
        },

        guard: {
          csrfExemptSessionTypes: [schema.SessionTypeValues.MOBILE],
          refreshTokenBindingExemptSessionTypes: [schema.SessionTypeValues.MOBILE],
          csrfExemptTransports: ['graphql'],
          onAuthenticated: async (requestService, auth) => {
            // Reads context from the header, or the equivalent query param on SSE where headers can't be set
            const readContext = (name: string, param: string): string | undefined => {
              const value = requestService.getHeader(name);
              return (Array.isArray(value) ? value[0] : value) || requestService.getQueryParam(param);
            };

            // Workspace context: SITE > SALES_ORG > PURCHASING_ORG > LE; none = ORG workspace
            const applyContextHeaders = () => {
              const siteId = readContext('x-site-id', 'siteId');
              if (siteId) auth.siteId = siteId;
              const salesOrganizationId = readContext('x-so-id', 'soId');
              if (salesOrganizationId) auth.salesOrganizationId = salesOrganizationId;
              const purchasingOrganizationId = readContext('x-po-id', 'poId');
              if (purchasingOrganizationId) auth.purchasingOrganizationId = purchasingOrganizationId;
              const legalEntityId = readContext('x-le-id', 'leId');
              if (legalEntityId) auth.legalEntityId = legalEntityId;
            };

            if (auth.kind === 'app') {
              // Fills organizationId, appId, appType and the credential's grants.
              await appRequestResolver.resolve(requestService, auth);
              applyContextHeaders();
              return;
            }

            if (auth.kind === 'cloud') {
              // No workspace headers: the control plane names an organization, never a workspace within it.
              cloudRequestResolver.resolve(requestService, auth);
              return;
            }

            if (auth.kind === 'oauth') {
              // No route here declares AuthType.OAuth, so this cannot happen today.
              throw new UnauthorizedException('OAuth credentials are not accepted on this server');
            }

            // The org claim is a consistency check only — the org always derives from the session
            const orgIdHeader = readContext('x-org-id', 'orgId');
            if (orgIdHeader && orgIdHeader !== auth.organizationId) {
              throw new UnauthorizedException('Organization mismatch — header does not match this session');
            }

            const requestSubdomain = requestService.getHostname().split('.')[0];
            if (!requestSubdomain) {
              throw new UnauthorizedException('Invalid request host');
            }

            if (auth.subdomain !== requestSubdomain) {
              throw new UnauthorizedException('Invalid request host');
            }

            auth.subdomain = requestSubdomain;

            applyContextHeaders();
          },
        },
      }),
    }),

    // Health check + CSRF endpoints
    RootModule,
    // Globally provided EmailService
    EmailModule,
    // Server-stored data table view state
    DataTableModule.forRoot({ tableViews: schema.tableViews }),
    ContextStateModule,
    // Permission-set cache + @RequirePermission guard
    RbacModule,
    // Cloud-signature guard + org-scope/RLS interceptors (global)
    SecurityModule,
    // One CacheService for every module; each cache keys under its own prefix (site:context, poctx, owner:name, …).
    // Driver from validated config: lru = in-memory per-instance (default); redis = shared across instances
    CacheModule.forRootAsync({
      global: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        driver: config.get<'lru' | 'redis'>('CACHE_DRIVER') ?? 'lru',
        lru: { max: 40000 },
      }),
    }),
    // Per-site context cache (timezone, currency, group chain)
    SiteContextModule,
    LegalEntityContextModule,
    PurchasingOrgContextModule,
    SalesOrgContextModule,
    OwnerNamesModule,

    // --- Domain modules (services + repositories only) ---
    SessionDomainModule,
    AppDomainModule,
    VerificationDomainModule,
    LegalEntityDomainModule,
    SiteDomainModule,
    PurchasingOrganizationDomainModule,
    CatalogDomainModule,
    OrganizationDomainModule,
    UserDomainModule,
    UserRoleDomainModule,
    UserPermissionsDomainModule,

    // JetStream — publish from anywhere, and one durable consumer per @OnEvent handler
    JetStreamModule.forRootAsync({
      inject: [ConfigService, PrimaryDatabaseService],
      useFactory: (config: ConfigService, db: PrimaryDatabaseService) => ({
        service: 'core',
        natsUrl: config.get<string>('NATS_URL', 'nats://localhost:4222'),
        // An event arrives outside any request, so the tenant comes off the envelope rather than the guard
        runInOrgContext: <T>(orgId: string, run: () => Promise<T>) => db.runWithRlsContext({ orgId }, run),
      }),
    }),
    // NATS client (gateway mode) — resolves the workspace context from request.auth (site context derives its LE, an
    // LE context its currency, a purchasing org its sites and the caller's purchasing groups, a sales org its LE and
    // its areas' sites)
    NatsClientModule.forRoot({
      imports: [SiteContextModule, LegalEntityContextModule, PurchasingOrgContextModule, SalesOrgContextModule],
      inject: [
        ConfigService,
        SiteContextResolverService,
        LegalEntityContextResolverService,
        PurchasingOrgContextResolverService,
        SalesOrgContextResolverService,
      ],
      useFactory: (
        config: ConfigService,
        siteContextResolver: SiteContextResolverService,
        legalEntityContextResolver: LegalEntityContextResolverService,
        purchasingOrgContextResolver: PurchasingOrgContextResolverService,
        salesOrgContextResolver: SalesOrgContextResolverService,
      ) => ({
        natsUrl: config.get<string>('NATS_URL'),
        services: [{ name: 'commerce' }, { name: 'communications' }, { name: 'payments' }, { name: 'logistics' }],
        contextCodec: workspaceNatsCodec,
        contextResolver: async (request): Promise<NatsHeaders | null> => {
          const auth = request.auth;
          // A cloud-signed call without an organization IS the platform scope: the send goes out with no RLS headers,
          // the receiving service sets no GUCs, and its policies resolve only the NULL-org (platform-owned) rows — e.g.
          // platform SMS providers.
          if (auth?.kind === 'cloud' && !auth.organizationId) {
            return {
              orgId: '',
              userId: '',
              appId: '',
              siteId: '',
              legalEntityId: '',
              salesOrgId: '',
              purchasingOrgId: '',
              purchasingOrgIds: '',
              salesOrgIds: '',
              purchasingGroupIds: '',
              siteIds: '',
              siteContexts: '',
              siteTimezone: '',
              leCurrencyCode: '',
              platform: '',
              sessionId: '',
            };
          }
          // For every other caller an organization is mandatory — without one the receiving service would run with
          // app.org_id unset, matching no rows rather than failing.
          if (!auth?.organizationId) return null;

          const orgId = auth.organizationId;

          const { userId, appId, platform, sessionId } = requestCaller(auth);

          // A site workspace carries the full site context, derives its legal entity and names the purchasing orgs it
          // belongs to
          if (auth.siteId) {
            const siteContext = await siteContextResolver.resolve(auth.siteId);
            const purchasingOrgIds = await purchasingOrgContextResolver.resolveSitePurchasingOrgIds(auth.siteId);
            const salesOrgIds = await salesOrgContextResolver.resolveSiteSalesOrgIds(auth.siteId);
            return {
              orgId,
              userId,
              appId,
              siteId: auth.siteId,
              legalEntityId: siteContext.legalEntityId,
              salesOrgId: '',
              purchasingOrgId: '',
              purchasingOrgIds: purchasingOrgIds.join(','),
              salesOrgIds: salesOrgIds.join(','),
              purchasingGroupIds: '',
              siteIds: '',
              siteContexts: encodeSiteContexts([
                {
                  siteId: auth.siteId,
                  legalEntityId: siteContext.legalEntityId,
                  currencyCode: siteContext.leCurrencyCode,
                  timezone: siteContext.siteTimezone,
                  registrationId: siteContext.registrationId,
                },
              ]),
              siteTimezone: siteContext.siteTimezone,
              leCurrencyCode: siteContext.leCurrencyCode,
              platform,
              sessionId,
            };
          }

          // A sales-org workspace carries its legal entity with that entity's currency, and the sites delivering for its
          // areas
          if (auth.salesOrganizationId) {
            const salesOrgContext = await salesOrgContextResolver.resolve(auth.salesOrganizationId);
            return {
              orgId,
              userId,
              appId,
              siteId: '',
              legalEntityId: salesOrgContext.legalEntityId,
              salesOrgId: auth.salesOrganizationId,
              purchasingOrgId: '',
              purchasingOrgIds: '',
              salesOrgIds: '',
              purchasingGroupIds: '',
              siteIds: salesOrgContext.siteContexts.map((site) => site.siteId).join(','),
              siteContexts: encodeSiteContexts(salesOrgContext.siteContexts),
              siteTimezone: '',
              leCurrencyCode: salesOrgContext.leCurrencyCode,
              platform,
              sessionId,
            };
          }

          // A purchasing-org workspace carries its sites with each site's context, the sales orgs our sites supply each
          // other through, and the purchasing groups the caller is limited to (empty = every group)
          if (auth.purchasingOrganizationId) {
            const siteContexts = await purchasingOrgContextResolver.resolveSiteContexts(auth.purchasingOrganizationId);
            const purchasingGroupIds =
              auth.kind === 'session'
                ? await purchasingOrgContextResolver.resolveCallerGroupIds(auth.userId, auth.purchasingOrganizationId)
                : [];
            const supplyingSalesOrgIds = await salesOrgContextResolver.resolveSupplyingSalesOrgIds(orgId);
            return {
              orgId,
              userId,
              appId,
              siteId: '',
              legalEntityId: '',
              salesOrgId: '',
              purchasingOrgId: auth.purchasingOrganizationId,
              purchasingOrgIds: '',
              salesOrgIds: supplyingSalesOrgIds.join(','),
              purchasingGroupIds: purchasingGroupIds.join(','),
              siteIds: siteContexts.map((site) => site.siteId).join(','),
              siteContexts: encodeSiteContexts(siteContexts),
              siteTimezone: '',
              leCurrencyCode: '',
              platform,
              sessionId,
            };
          }

          const legalEntityContext = auth.legalEntityId
            ? await legalEntityContextResolver.resolve(auth.legalEntityId)
            : undefined;
          const legalEntityPurchasing = auth.legalEntityId
            ? await purchasingOrgContextResolver.resolveLegalEntity(auth.legalEntityId)
            : undefined;

          // LE / org workspaces pass their own context through, an LE its currency, its sites' contexts and the
          // purchasing orgs serving them too; empty values are omitted from the headers
          return {
            orgId,
            userId,
            appId,
            siteId: '',
            legalEntityId: auth.legalEntityId ?? '',
            salesOrgId: '',
            purchasingOrgId: '',
            purchasingOrgIds: legalEntityPurchasing?.purchasingOrgIds.join(',') ?? '',
            salesOrgIds: '',
            purchasingGroupIds: '',
            siteIds: '',
            siteContexts: legalEntityPurchasing ? encodeSiteContexts(legalEntityPurchasing.siteContexts) : '',
            siteTimezone: '',
            leCurrencyCode: legalEntityContext?.leCurrencyCode ?? '',
            platform,
            sessionId,
          };
        },
      }),
    }),

    // --- API modules (controllers + DTOs + docs) ---
    AppApiModule,
    CoreSelectApiModule,
    AuthApiModule,
    // Public storefront surface — one signed mutation, tenant from the app's client id
    UserApiModule,
    OrganizationApiModule,
    StructureApiModule,
    CommerceAppGatewayModule,
    CommunicationsAppGatewayModule,
    StructureAppGatewayModule,
    // Storefront payments surface — intents and cart checkout over the app GraphQL schema
    PaymentsAppGatewayModule,
    // Storefront delivery checks over the app GraphQL schema
    LogisticsAppGatewayModule,
    CatalogApiModule,
    // Signed internal parked-events endpoints — deployment-wide, read off the JetStream terminated stream; unprefixed so
    // their paths match the Ed25519-signed request path
    PlatformApiModule,
    UserPermissionsApiModule,
    MediaApiModule,
    // Profile and security management
    AccountModule,
    // Forwards requests to commerce-service via NATS
    CommerceGatewayModule,
    // Forwards requests to communications-service via NATS
    CommunicationsGatewayModule,
    // Signed internal communications endpoints (OTP config options) — deliberately unprefixed so their paths match the
    // Ed25519-signed request path
    CommunicationsInternalModule,
    // Public Meta delivery callbacks — unprefixed so the path matches what is registered with Meta
    WhatsappWebhookModule,
    // The one fixed origin allowed to spawn Meta's Embedded Signup popup — unprefixed for the same reason: its absolute
    // URL is registered in the Meta app's allowed-domain lists
    WhatsappEmbeddedSignupBrokerModule,
    // Public payment-provider callbacks — unprefixed so the path matches the URL registered with the provider
    PaymentWebhookModule,
    // Queues payment events for the paying app's webhook and runs the delivery worker
    PaymentEventsModule,
    // Public logistics-provider callbacks — unprefixed for the same reason
    LogisticsWebhookModule,
    // The hosted checkout callback an embedded gateway checkout posts its result to — unprefixed for the same reason
    CheckoutCallbackModule,
    // Forwards requests to the self-hosted Gitea instance over HTTP
    GiteaGatewayModule,
    // Signed internal Gitea endpoint (pull-token) — deliberately unprefixed so its path matches the Ed25519-signed
    // request path; must NOT go under the gitea-api RouterModule prefix
    GiteaInternalModule,
    // Signed internal storage endpoint (org-storage) — deliberately unprefixed so its path matches the Ed25519-signed
    // request path, same as GiteaInternalModule
    StorageInternalModule,
    RouterModule.register([{ path: 'commerce-api', module: CommerceGatewayModule }]),
    RouterModule.register([{ path: 'communications-api', module: CommunicationsGatewayModule }]),
    RouterModule.register([{ path: 'gitea-api', module: GiteaGatewayModule }]),
    RouterModule.register([{ path: 'account', module: AccountModule }]),
  ],
})
export class AppModule {}
