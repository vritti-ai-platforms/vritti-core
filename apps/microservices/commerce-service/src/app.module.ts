import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { DatabaseModule, type DatabaseModuleOptions, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { JetStreamModule } from '@vritti/api-sdk/jetstream';
import { NatsClientModule } from '@vritti/api-sdk/nats';
import { ActivityModule, NatsActivityActorInterceptor } from '@vritti/platform/activity/server';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { workspaceRoleOf } from '@vritti/platform/tenancy';
import { activities, activitySubjects } from '@/db/schema';
import { DB_SCHEMA } from '@/db/schema/commerce-schema';
import { relations } from '@/db/schema/relations';
import { ClientsModule } from './common/clients/clients.module';
import { RlsInterceptor } from './common/interceptors/rls.interceptor';
import { validate } from './config/env.validation';
import { LeAttributeTemplatesModule } from './modules/legal-entity/attribute-templates/attribute-templates.module';
import { LeCartsModule } from './modules/legal-entity/carts/carts.module';
import { LeCatalogChannelsModule } from './modules/legal-entity/catalog-channels/catalog-channels.module';
import { LeCatalogsModule } from './modules/legal-entity/catalogs/catalogs.module';
import { LeCustomerBillingModule } from './modules/legal-entity/customer-billing/customer-billing.module';
import { LeDimensionTemplatesModule } from './modules/legal-entity/dimension-templates/dimension-templates.module';
import { LeEntityDetailsModule } from './modules/legal-entity/entity-details/entity-details.module';
import { LeGoodsReceiptsModule } from './modules/legal-entity/goods-receipts/goods-receipts.module';
import { LeInboundDeliveriesModule } from './modules/legal-entity/inbound-deliveries/inbound-deliveries.module';
import { LeInventoryItemsModule } from './modules/legal-entity/inventory-items/inventory-items.module';
import { LeOfferingsModule } from './modules/legal-entity/offerings/offerings.module';
import { LePurchaseOrdersModule } from './modules/legal-entity/purchase-orders/purchase-orders.module';
import { LeSupplierBillingModule } from './modules/legal-entity/supplier-billing/supplier-billing.module';
import { LeSuppliersModule } from './modules/legal-entity/suppliers/suppliers.module';
import { OrgActivitiesModule } from './modules/organization/activities/activities.module';
import { OrgAttributeTemplatesModule } from './modules/organization/attribute-templates/attribute-templates.module';
import { OrgCatalogChannelsModule } from './modules/organization/catalog-channels/catalog-channels.module';
import { OrgCatalogsModule } from './modules/organization/catalogs/catalogs.module';
import { OrgCategoriesModule } from './modules/organization/categories/categories.module';
import { OrgCheckoutsModule } from './modules/organization/checkouts/checkouts.module';
import { OrgCompaniesModule } from './modules/organization/companies/companies.module';
import { OrgCostCategoriesModule } from './modules/organization/cost-categories/cost-categories.module';
import { OrgDimensionTemplatesModule } from './modules/organization/dimension-templates/dimension-templates.module';
import { OrgIntercompanyBalancesModule } from './modules/organization/intercompany-balances/intercompany-balances.module';
import { OrgInventoryItemsModule } from './modules/organization/inventory-items/inventory-items.module';
import { OrgLegalEntityPartiesModule } from './modules/organization/legal-entity-parties/legal-entity-parties.module';
import { OrgOfferingsModule } from './modules/organization/offerings/offerings.module';
import { OrgPackagingTypesModule } from './modules/organization/packaging-types/packaging-types.module';
import { OrgPaymentTermsModule } from './modules/organization/payment-terms/payment-terms.module';
import { OrgPeopleModule } from './modules/organization/people/people.module';
import { OrgPurchasingGroupsModule } from './modules/organization/purchasing-groups/purchasing-groups.module';
import { OrgStorageTypesModule } from './modules/organization/storage-types/storage-types.module';
import { OrgStructureReferencesModule } from './modules/organization/structure-references/structure-references.module';
import { OrgSuppliersModule } from './modules/organization/suppliers/suppliers.module';
import { OrgTaxClassesModule } from './modules/organization/tax-classes/tax-classes.module';
import { OrgTaxComponentsModule } from './modules/organization/tax-components/tax-components.module';
import { OrgTaxGroupsModule } from './modules/organization/tax-groups/tax-groups.module';
import { OrgTaxJurisdictionsModule } from './modules/organization/tax-jurisdictions/tax-jurisdictions.module';
import { OrgTransportDocumentRulesModule } from './modules/organization/transport-document-rules/transport-document-rules.module';
import { OrgUomModule } from './modules/organization/uom/uom.module';
import { OrgWishlistModule } from './modules/organization/wishlist/wishlist.module';
import { PoActivitiesModule } from './modules/purchasing-org/activities/activities.module';
import { PoInventoryItemsModule } from './modules/purchasing-org/inventory-items/inventory-items.module';
import { PoPurchaseOrdersModule } from './modules/purchasing-org/purchase-orders/purchase-orders.module';
import { PoPurchasesModule } from './modules/purchasing-org/purchases/purchases.module';
import { PoQuotationsModule } from './modules/purchasing-org/quotations/quotations.module';
import { PoSupplierPricingModule } from './modules/purchasing-org/suppliers/supplier-pricing.module';
import { PoSuppliersModule } from './modules/purchasing-org/suppliers/suppliers.module';
import { SelectModule } from './modules/select/select.module';
import { SiteActivitiesModule } from './modules/site/activities/activities.module';
import { SiteAttributeTemplatesModule } from './modules/site/attribute-templates/attribute-templates.module';
import { SiteCartsModule } from './modules/site/carts/carts.module';
import { SiteCatalogChannelsModule } from './modules/site/catalog-channels/catalog-channels.module';
import { SiteCatalogsModule } from './modules/site/catalogs/catalogs.module';
import { SiteCustomerBillingModule } from './modules/site/customer-billing/customer-billing.module';
import { SiteCustomersModule } from './modules/site/customers/customers.module';
import { SiteDimensionTemplatesModule } from './modules/site/dimension-templates/dimension-templates.module';
import { SiteGoodsReceiptsModule } from './modules/site/goods-receipts/goods-receipts.module';
import { SiteInboundDeliveriesModule } from './modules/site/inbound-deliveries/inbound-deliveries.module';
import { SiteInventoryItemsModule } from './modules/site/inventory-items/inventory-items.module';
import { SiteLocationsModule } from './modules/site/locations/locations.module';
import { SiteLocationQuantsModule } from './modules/site/locations/quants/location-quants.module';
import { SiteOfferingsModule } from './modules/site/offerings/offerings.module';
import { SiteOrdersModule } from './modules/site/orders/orders.module';
import { SiteOutboundDeliveriesModule } from './modules/site/outbound-deliveries/outbound-deliveries.module';
import { SitePosTerminalsModule } from './modules/site/pos-terminals/pos-terminals.module';
import { SitePurchaseOrdersModule } from './modules/site/purchase-orders/purchase-orders.module';
import { SitePurchasesModule } from './modules/site/purchases/purchases.module';
import { SiteStockAdjustmentsModule } from './modules/site/stock-adjustments/stock-adjustments.module';
import { SiteSuppliersModule } from './modules/site/suppliers/suppliers.module';
import { UserActivitiesModule } from './modules/user/activities/activities.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
      validate,
    }),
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
          maxConnections: 20,
          applyRlsContext: async (client, ctx) => {
            const r = ctx as NatsHeaders;
            // Only set the GUCs the workspace context carries — unset GUCs read as NULL in policies instead of failing uuid casts.
            // JIT is off: the RLS subqueries inflate cost estimates past jit_above_cost, so short queries spent seconds
            // compiling; a query that gains from it turns it back on with SET LOCAL jit = on in its transaction
            const parts = ["set_config('app.org_id', $1, true)", "set_config('jit', 'off', true)"];
            const values: string[] = [r.orgId];
            // The request runs as the role of its workspace, so each read policy adds the plain test that workspace
            // applies, which an index can serve
            parts.push(`set_config('role', $${values.length + 1}, true)`);
            values.push(workspaceRoleOf(r));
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
            if (r.siteGroupId) {
              parts.push(`set_config('app.site_group_id', $${values.length + 1}, true)`);
              values.push(r.siteGroupId);
            }
            if (r.purchasingOrgId) {
              parts.push(`set_config('app.purchasing_org_id', $${values.length + 1}, true)`);
              values.push(r.purchasingOrgId);
            }
            // The purchasing orgs a site or legal entity workspace reads (a site's, or those serving an LE's sites)
            if (r.purchasingOrgIds) {
              parts.push(`set_config('app.purchasing_org_ids', $${values.length + 1}, true)`);
              values.push(r.purchasingOrgIds);
            }
            // The purchasing groups the caller is limited to in a purchasing org — absent means every group
            if (r.purchasingGroupIds) {
              parts.push(`set_config('app.purchasing_group_ids', $${values.length + 1}, true)`);
              values.push(r.purchasingGroupIds);
            }
            // The group's or purchasing org's member sites — absent means the workspace reads org-owned rows only
            if (r.siteIds) {
              parts.push(`set_config('app.site_ids', $${values.length + 1}, true)`);
              values.push(r.siteIds);
            }
            await client.query(`SELECT ${parts.join(', ')}`, values);
          },
        };
        return options;
      },
    }),
    // JetStream — publish from anywhere, and one durable consumer per @OnEvent handler
    JetStreamModule.forRootAsync({
      inject: [ConfigService, PrimaryDatabaseService],
      useFactory: (config: ConfigService, db: PrimaryDatabaseService) => ({
        service: 'commerce',
        natsUrl: config.get<string>('NATS_URL', 'nats://localhost:4222'),
        // An event is not a NATS request, so no interceptor set the tenant — it comes off the envelope instead
        runInOrgContext: <T>(orgId: string, run: () => Promise<T>) => db.runWithRlsContext({ orgId }, run),
      }),
    }),
    // Commerce is the one service that calls the others: couriers through logistics, payments through payments
    NatsClientModule.forMicroservice({
      useFactory: () => ({ services: [{ name: 'logistics' }, { name: 'payments' }] }),
    }),
    ClientsModule,
    OrgCategoriesModule,
    LeCartsModule,
    SiteCartsModule,
    OrgWishlistModule,
    OrgCheckoutsModule,
    OrgPeopleModule,
    OrgPurchasingGroupsModule,
    OrgStructureReferencesModule,
    OrgCompaniesModule,
    OrgLegalEntityPartiesModule,
    OrgPaymentTermsModule,
    OrgSuppliersModule,
    OrgStorageTypesModule,
    ActivityModule.forRoot({ table: activities, subjects: activitySubjects }),
    OrgActivitiesModule,
    UserActivitiesModule,
    OrgPackagingTypesModule,
    OrgTransportDocumentRulesModule,
    OrgTaxClassesModule,
    OrgTaxComponentsModule,
    OrgTaxGroupsModule,
    OrgTaxJurisdictionsModule,
    OrgUomModule,
    OrgCatalogsModule,
    LeCatalogsModule,
    SiteCatalogsModule,
    OrgCatalogChannelsModule,
    LeCatalogChannelsModule,
    SiteCatalogChannelsModule,
    OrgInventoryItemsModule,
    OrgAttributeTemplatesModule,
    OrgDimensionTemplatesModule,
    OrgOfferingsModule,
    OrgCostCategoriesModule,
    LeInventoryItemsModule,
    LeEntityDetailsModule,
    LeSuppliersModule,
    LeSupplierBillingModule,
    LePurchaseOrdersModule,
    LeGoodsReceiptsModule,
    LeInboundDeliveriesModule,
    LeAttributeTemplatesModule,
    LeDimensionTemplatesModule,
    LeOfferingsModule,
    SiteAttributeTemplatesModule,
    SiteDimensionTemplatesModule,
    SiteOfferingsModule,
    SiteInventoryItemsModule,
    SitePurchaseOrdersModule,
    SitePurchasesModule,
    SiteActivitiesModule,
    PoInventoryItemsModule,
    PoPurchasesModule,
    PoActivitiesModule,
    PoPurchaseOrdersModule,
    PoSupplierPricingModule,
    PoQuotationsModule,
    PoSuppliersModule,
    SiteGoodsReceiptsModule,
    SiteInboundDeliveriesModule,
    SiteLocationsModule,
    SiteLocationQuantsModule,
    SiteStockAdjustmentsModule,
    SiteCustomerBillingModule,
    LeCustomerBillingModule,
    OrgIntercompanyBalancesModule,
    SitePosTerminalsModule,
    SiteCustomersModule,
    SiteOrdersModule,
    SiteOutboundDeliveriesModule,
    SiteSuppliersModule,
    SelectModule,
  ],
  providers: [
    {
      provide: APP_INTERCEPTOR,
      useClass: RlsInterceptor,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: NatsActivityActorInterceptor,
    },
  ],
})
export class AppModule {}
