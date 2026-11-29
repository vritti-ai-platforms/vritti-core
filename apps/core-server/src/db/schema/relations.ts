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
    siteGroups: r.many.siteGroups(),
    purchasingOrganizations: r.many.purchasingOrganizations(),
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
    bankAccounts: r.many.bankAccounts(),
  },

  // Bank account relations
  bankAccounts: {
    legalEntity: r.one.legalEntities({
      from: r.bankAccounts.legalEntityId,
      to: r.legalEntities.id,
    }),
    payoutAccounts: r.many.payoutAccounts(),
  },

  // Payment gateway config relations
  paymentGatewayConfigs: {
    organization: r.one.organizations({
      from: r.paymentGatewayConfigs.organizationId,
      to: r.organizations.id,
    }),
    payoutAccounts: r.many.payoutAccounts(),
  },

  // Payout channel bank account relations — a scope's bank account
  payoutChannelBankAccounts: {
    bankAccount: r.one.bankAccounts({
      from: r.payoutChannelBankAccounts.bankAccountId,
      to: r.bankAccounts.id,
    }),
    payoutChannels: r.many.payoutChannels(),
  },

  // Payout channel relations — a payout account switched on for a scope
  payoutChannels: {
    payoutChannelBankAccount: r.one.payoutChannelBankAccounts({
      from: r.payoutChannels.payoutChannelBankAccountId,
      to: r.payoutChannelBankAccounts.id,
    }),
    payoutAccount: r.one.payoutAccounts({
      from: r.payoutChannels.payoutAccountId,
      to: r.payoutAccounts.id,
    }),
  },

  // Payout account relations
  payoutAccounts: {
    payoutChannels: r.many.payoutChannels(),
    paymentGatewayConfig: r.one.paymentGatewayConfigs({
      from: r.payoutAccounts.paymentGatewayConfigId,
      to: r.paymentGatewayConfigs.id,
    }),
    bankAccount: r.one.bankAccounts({
      from: r.payoutAccounts.bankAccountId,
      to: r.bankAccounts.id,
    }),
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

  // Site group relations
  siteGroups: {
    organization: r.one.organizations({
      from: r.siteGroups.organizationId,
      to: r.organizations.id,
    }),
    parent: r.one.siteGroups({
      from: r.siteGroups.parentId,
      to: r.siteGroups.id,
      alias: 'groupParent',
    }),
    children: r.many.siteGroups({
      alias: 'groupParent',
    }),
    sites: r.many.sites(),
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

  // Site relations
  sites: {
    organization: r.one.organizations({
      from: r.sites.organizationId,
      to: r.organizations.id,
    }),
    group: r.one.siteGroups({
      from: r.sites.groupId,
      to: r.siteGroups.id,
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
    siteGroup: r.one.siteGroups({
      from: r.userRoleAssignments.siteGroupId,
      to: r.siteGroups.id,
    }),
    legalEntity: r.one.legalEntities({
      from: r.userRoleAssignments.legalEntityId,
      to: r.legalEntities.id,
    }),
    purchasingOrganization: r.one.purchasingOrganizations({
      from: r.userRoleAssignments.purchasingOrganizationId,
      to: r.purchasingOrganizations.id,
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
