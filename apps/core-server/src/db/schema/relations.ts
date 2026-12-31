import { defineRelations } from '@vritti/api-sdk/drizzle-orm';
import * as schema from './index';

export const relations = defineRelations(schema, (r) => ({
  // User relations
  users: {
    sessions: r.many.sessions(),
    verifications: r.many.verifications(),
    organization: r.one.organizations({
      from: r.users.organizationId,
      to: r.organizations.id,
      optional: false,
    }),
    roleAssignments: r.many.userRoleAssignments(),
  },

  // Media relations
  media: {
    uploadedByUser: r.one.users({
      from: r.media.uploadedBy,
      to: r.users.id,
    }),
  },

  // Session relations
  sessions: {
    user: r.one.users({
      from: r.sessions.userId,
      to: r.users.id,
    }),
  },

  // Verification relations
  verifications: {
    user: r.one.users({
      from: r.verifications.userId,
      to: r.users.id,
    }),
  },

  // Organization relations
  organizations: {
    users: r.many.users(),
    apps: r.many.apps(),
    sites: r.many.sites(),
    purchasingOrganizations: r.many.purchasingOrganizations(),
    salesOrganizations: r.many.salesOrganizations(),
    divisions: r.many.divisions(),
    distributionChannels: r.many.distributionChannels(),
    roles: r.many.roles(),
    legalEntities: r.many.legalEntities(),
    orgServices: r.many.orgServices(),
  },

  apps: {
    organization: r.one.organizations({
      from: r.apps.organizationId,
      to: r.organizations.id,
    }),
  },

  // Provisioned external service relations
  orgServices: {
    organization: r.one.organizations({
      from: r.orgServices.organizationId,
      to: r.organizations.id,
    }),
  },

  legalEntities: {
    organization: r.one.organizations({
      from: r.legalEntities.organizationId,
      to: r.organizations.id,
    }),
    parent: r.one.legalEntities({
      from: r.legalEntities.parentId,
      to: r.legalEntities.id,
      alias: 'leParent',
    }),
    subsidiaries: r.many.legalEntities({
      alias: 'leParent',
    }),
    sites: r.many.sites(),
  },

  // Outbound webhook endpoint relations
  appWebhookEndpoints: {
    app: r.one.apps({
      from: r.appWebhookEndpoints.appId,
      to: r.apps.id,
    }),
    deliveries: r.many.webhookDeliveries(),
  },

  // Outbound webhook delivery relations
  webhookDeliveries: {
    endpoint: r.one.appWebhookEndpoints({
      from: r.webhookDeliveries.endpointId,
      to: r.appWebhookEndpoints.id,
    }),
  },

  // Purchasing organization relations
  purchasingOrganizations: {
    organization: r.one.organizations({
      from: r.purchasingOrganizations.organizationId,
      to: r.organizations.id,
    }),
    sites: r.many.purchasingOrganizationSites(),
  },

  purchasingOrganizationSites: {
    purchasingOrganization: r.one.purchasingOrganizations({
      from: r.purchasingOrganizationSites.purchasingOrganizationId,
      to: r.purchasingOrganizations.id,
    }),
    site: r.one.sites({
      from: r.purchasingOrganizationSites.siteId,
      to: r.sites.id,
    }),
  },

  // Sales organization relations
  salesOrganizations: {
    organization: r.one.organizations({
      from: r.salesOrganizations.organizationId,
      to: r.organizations.id,
    }),
    legalEntity: r.one.legalEntities({
      from: r.salesOrganizations.legalEntityId,
      to: r.legalEntities.id,
    }),
    salesAreas: r.many.salesAreas(),
    divisions: r.many.salesOrganizationDivisions(),
    channels: r.many.salesOrganizationChannels(),
  },

  divisions: {
    organization: r.one.organizations({
      from: r.divisions.organizationId,
      to: r.organizations.id,
    }),
  },

  salesOrganizationDivisions: {
    salesOrganization: r.one.salesOrganizations({
      from: r.salesOrganizationDivisions.salesOrganizationId,
      to: r.salesOrganizations.id,
    }),
    division: r.one.divisions({
      from: r.salesOrganizationDivisions.divisionId,
      to: r.divisions.id,
    }),
  },

  distributionChannels: {
    organization: r.one.organizations({
      from: r.distributionChannels.organizationId,
      to: r.organizations.id,
    }),
  },

  salesOrganizationChannels: {
    salesOrganization: r.one.salesOrganizations({
      from: r.salesOrganizationChannels.salesOrganizationId,
      to: r.salesOrganizations.id,
    }),
    channel: r.one.distributionChannels({
      from: r.salesOrganizationChannels.distributionChannelId,
      to: r.distributionChannels.id,
    }),
  },

  salesAreas: {
    salesOrganization: r.one.salesOrganizations({
      from: r.salesAreas.salesOrganizationId,
      to: r.salesOrganizations.id,
    }),
    channel: r.one.distributionChannels({
      from: r.salesAreas.distributionChannelId,
      to: r.distributionChannels.id,
    }),
    division: r.one.divisions({
      from: r.salesAreas.divisionId,
      to: r.divisions.id,
    }),
  },

  salesOrganizationChannelSites: {
    salesOrganization: r.one.salesOrganizations({
      from: r.salesOrganizationChannelSites.salesOrganizationId,
      to: r.salesOrganizations.id,
    }),
    channel: r.one.distributionChannels({
      from: r.salesOrganizationChannelSites.distributionChannelId,
      to: r.distributionChannels.id,
    }),
    site: r.one.sites({
      from: r.salesOrganizationChannelSites.siteId,
      to: r.sites.id,
    }),
  },

  // Site relations
  sites: {
    organization: r.one.organizations({
      from: r.sites.organizationId,
      to: r.organizations.id,
    }),
    legalEntity: r.one.legalEntities({
      from: r.sites.legalEntityId,
      to: r.legalEntities.id,
    }),
  },

  // Role relations
  roles: {
    organization: r.one.organizations({
      from: r.roles.organizationId,
      to: r.organizations.id,
    }),
    assignments: r.many.userRoleAssignments(),
  },

  // User role assignment relations
  userRoleAssignments: {
    user: r.one.users({
      from: r.userRoleAssignments.userId,
      to: r.users.id,
    }),
    role: r.one.roles({
      from: r.userRoleAssignments.roleId,
      to: r.roles.id,
    }),
    site: r.one.sites({
      from: r.userRoleAssignments.siteId,
      to: r.sites.id,
    }),
    legalEntity: r.one.legalEntities({
      from: r.userRoleAssignments.legalEntityId,
      to: r.legalEntities.id,
    }),
    purchasingOrganization: r.one.purchasingOrganizations({
      from: r.userRoleAssignments.purchasingOrganizationId,
      to: r.purchasingOrganizations.id,
    }),
    salesOrganization: r.one.salesOrganizations({
      from: r.userRoleAssignments.salesOrganizationId,
      to: r.salesOrganizations.id,
    }),
    purchasingGroups: r.many.userRoleAssignmentPurchasingGroups(),
  },

  userRoleAssignmentPurchasingGroups: {
    roleAssignment: r.one.userRoleAssignments({
      from: r.userRoleAssignmentPurchasingGroups.roleAssignmentId,
      to: r.userRoleAssignments.id,
    }),
  },
}));

// Gives every repository's `query` the columns and relations of its table
declare global {
  interface DrizzleSchema {
    relations: typeof relations;
  }
}
