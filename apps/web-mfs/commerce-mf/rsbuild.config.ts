import fs from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pluginModuleFederation } from '@module-federation/rsbuild-plugin';
import { defineConfig } from '@rsbuild/core';
import { pluginReact } from '@rsbuild/plugin-react';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const quantumUI = resolve(__dirname, '../../../..', 'quantum-ui');

// quantum-ui MF sharing is conditional on how it's installed:
// - LOCAL link (pnpm-workspace override → the sibling repo): the symlink breaks
//   MF's exports-based subpath resolution, so each share needs an explicit
//   `resolve` to the local lib/ source.
// - NPM package: resolves via its exports map and ships dist only (no lib/), so
//   the resolve path wouldn't exist — omit it.
// Detect by lib/ presence: it exists only in the linked source, never in npm dist.
const isLocalQuantumUI = fs.existsSync(resolve(quantumUI, 'lib', 'theme'));
const quantumUIShared = isLocalQuantumUI
  ? {
      '@vritti/quantum-ui': { singleton: true, resolve: quantumUI },
      '@vritti/quantum-ui/theme': { singleton: true, resolve: `${quantumUI}/lib/theme` },
      '@vritti/quantum-ui/context': { singleton: true, resolve: `${quantumUI}/lib/context` },
      '@vritti/quantum-ui/hooks': { singleton: true, resolve: `${quantumUI}/lib/hooks` },
      // The permission gate context must be the host's instance, or gated Buttons in the remote see no provider
      '@vritti/quantum-ui/PermissionGate': {
        singleton: true,
        resolve: `${quantumUI}/lib/components/PermissionGate`,
      },
    }
  : {
      '@vritti/quantum-ui': { singleton: true },
      '@vritti/quantum-ui/theme': { singleton: true },
      '@vritti/quantum-ui/context': { singleton: true },
      '@vritti/quantum-ui/hooks': { singleton: true },
      '@vritti/quantum-ui/PermissionGate': { singleton: true },
    };

const useHttps = process.env.USE_HTTPS === 'true';

export default defineConfig({
  // Federated remote: its chunks must load from where remoteEntry.js is served
  // (mf.<domain>/commerce-mf/ or localm:3014), NOT the host origin. 'auto' derives
  // the public path from the runtime script location without hardcoding a URL.
  // dev.assetPrefix and output.assetPrefix are SEPARATE — the MF plugin otherwise
  // defaults the dev manifest publicPath to the dev server's localhost URL, so the
  // host loads the manifest from localm:3014 but chunks resolve to localhost:3014.
  dev: {
    assetPrefix: 'auto',
  },
  output: {
    assetPrefix: 'auto',
  },
  server: {
    port: 3014,
    host: '0.0.0.0',
    historyApiFallback: true,
    ...(useHttps && {
      https: {
        key: fs.readFileSync('../../../certs/_wildcard.local.vrittiai.com+4-key.pem'),
        cert: fs.readFileSync('../../../certs/_wildcard.local.vrittiai.com+4.pem'),
      },
    }),
  },
  plugins: [
    pluginReact(),
    pluginModuleFederation({
      name: 'commerce',
      filename: 'remoteEntry.[contenthash:8].js',
      exposes: {
        './Org/CatalogChannels': './src/features/organization/catalog-channels/index.tsx',
        './Le/CatalogChannels': './src/features/legal-entity/catalog-channels/index.tsx',
        './Site/CatalogChannels': './src/features/site/catalog-channels/index.tsx',
        './Org/Catalogs': './src/features/organization/catalogs/index.tsx',
        './Org/Categories': './src/features/organization/categories/index.tsx',
        './Org/Companies': './src/features/organization/companies/index.tsx',
        './Org/CostCategories': './src/features/organization/cost-categories/index.tsx',
        './Org/AttributeTemplates': './src/features/organization/attribute-templates/index.tsx',
        './Org/DimensionTemplates': './src/features/organization/dimension-templates/index.tsx',
        './Org/Offerings': './src/features/organization/offerings/index.tsx',
        './Org/InventoryItems': './src/features/organization/inventory-items/index.tsx',
        './Org/People': './src/features/organization/people/index.tsx',
        './Org/PaymentTerms': './src/features/organization/payment-terms/index.tsx',
        './Org/PurchasingGroups': './src/features/organization/purchasing-groups/index.tsx',
        './Org/Suppliers': './src/features/organization/suppliers/index.tsx',
        './Org/StorageTypes': './src/features/organization/storage-types/index.tsx',
        './Org/SalesInvoices': './src/features/organization/sales-invoices/index.tsx',
        './Org/StockTransfers': './src/features/organization/stock-transfers/index.tsx',
        './Org/PackagingTypes': './src/features/organization/packaging-types/index.tsx',
        './Org/TaxClasses': './src/features/organization/tax-classes/index.tsx',
        './Org/TaxComponents': './src/features/organization/tax-components/index.tsx',
        './Org/TaxGroups': './src/features/organization/tax-groups/index.tsx',
        './Org/TaxJurisdictions': './src/features/organization/tax-jurisdictions/index.tsx',
        './Org/UOM': './src/features/organization/uom/index.tsx',
        './PurchasingOrg/PurchaseOrders': './src/features/purchasing-org/purchase-orders/index.tsx',
        './PurchasingOrg/Purchases': './src/features/purchasing-org/purchases/index.tsx',
        './PurchasingOrg/Quotations': './src/features/purchasing-org/quotations/index.tsx',
        './PurchasingOrg/StockTransfers': './src/features/purchasing-org/stock-transfers/index.tsx',
        './PurchasingOrg/Suppliers': './src/features/purchasing-org/suppliers/index.tsx',
        './Le/Carts': './src/features/legal-entity/carts/index.tsx',
        './Le/Catalogs': './src/features/legal-entity/catalogs/index.tsx',
        './Le/AttributeTemplates': './src/features/legal-entity/attribute-templates/index.tsx',
        './Le/DimensionTemplates': './src/features/legal-entity/dimension-templates/index.tsx',
        './Le/GoodsReceipts': './src/features/legal-entity/goods-receipts/index.tsx',
        './Le/InboundDeliveries': './src/features/legal-entity/inbound-deliveries/index.tsx',
        './Le/InventoryItems': './src/features/legal-entity/inventory-items/index.tsx',
        './Le/Offerings': './src/features/legal-entity/offerings/index.tsx',
        './Le/EntityDetails': './src/features/legal-entity/entity-details/index.tsx',
        './Le/PurchaseOrders': './src/features/legal-entity/purchase-orders/index.tsx',
        './Le/Suppliers': './src/features/legal-entity/suppliers/index.tsx',
        './Le/SalesInvoices': './src/features/legal-entity/sales-invoices/index.tsx',
        './Le/SupplierBilling': './src/features/legal-entity/supplier-billing/index.tsx',
        './Site/Carts': './src/features/site/carts/index.tsx',
        './Site/Catalogs': './src/features/site/catalogs/index.tsx',
        './Site/Customers': './src/features/site/customers/index.tsx',
        './Site/AttributeTemplates': './src/features/site/attribute-templates/index.tsx',
        './Site/DimensionTemplates': './src/features/site/dimension-templates/index.tsx',
        './Site/Offerings': './src/features/site/offerings/index.tsx',
        './Site/GoodsReceipts': './src/features/site/goods-receipts/index.tsx',
        './Site/InboundDeliveries': './src/features/site/inbound-deliveries/index.tsx',
        './Site/InventoryItems': './src/features/site/inventory-items/index.tsx',
        './Site/Locations': './src/features/site/locations/index.tsx',
        './Site/Orders': './src/features/site/orders/index.tsx',
        './Site/POSTerminals': './src/features/site/pos/index.tsx',
        './Site/PurchaseOrders': './src/features/site/purchase-orders/index.tsx',
        './Site/Purchases': './src/features/site/purchases/index.tsx',
        './Site/SalesInvoices': './src/features/site/sales-invoices/index.tsx',
        './Site/StockAdjustments': './src/features/site/stock-adjustments/index.tsx',
        './Site/StockTransfers': './src/features/site/stock-transfers/index.tsx',
        // Selectors the host renders outside any feature (breadcrumb switchers), so it never owns commerce's
        './Selectors/InventoryItem': './src/selectors/inventory-item/index.ts',
        './Selectors/Offering': './src/selectors/offering/index.ts',
        './Selectors/OfferingVariant': './src/selectors/offering-variant/index.ts',
        './Selectors/PaymentTerm': './src/selectors/payment-term/index.ts',
        './Selectors/Purchase': './src/selectors/purchase/index.ts',
        './Selectors/Supplier': './src/selectors/supplier/index.ts',
        './Selectors/SupplierItem': './src/selectors/supplier-item/index.ts',
        './Selectors/TaxClass': './src/selectors/tax-class/index.ts',
        './Selectors/TaxGroup': './src/selectors/tax-group/index.ts',
        './Selectors/Site': './src/selectors/site/index.ts',
        './Selectors/SiteSupplier': './src/selectors/site-supplier/index.ts',
      },
      shared: {
        react: { singleton: true, requiredVersion: '^19.2.0' },
        'react-dom': { singleton: true, requiredVersion: '^19.2.0' },
        'react-router-dom': { singleton: true },
        ...quantumUIShared,
        axios: { singleton: true },
        '@tanstack/react-query': { singleton: true },
      },
      dts: false,
    }),
  ],
  tools: {
    rspack: {
      ignoreWarnings: [
        /Critical dependency: the request of a dependency is an expression/,
        /Critical dependency: require function is used in a way in which dependencies cannot be statically extracted/,
      ],
      watchOptions: {
        ignored: ['**/node_modules/**', '**/dist/**', '**/cloud-server/**'],
      },
    },
  },
});
