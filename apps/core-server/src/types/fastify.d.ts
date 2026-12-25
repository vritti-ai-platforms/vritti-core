import type { FeatureUnlocks } from '@vritti/platform/licensing';

declare module 'fastify' {
  interface VrittiAuthBase {
    organizationId?: string;
    siteId?: string;
    purchasingOrganizationId?: string;
    salesOrganizationId?: string;
    legalEntityId?: string;
  }

  interface VrittiSessionAuth {
    subdomain: string;
  }

  interface VrittiAppAuth {
    permissions: FeatureUnlocks;

    partyId?: string;
  }
}
