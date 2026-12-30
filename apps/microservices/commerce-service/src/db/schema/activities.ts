import { sql } from '@vritti/api-sdk/drizzle-orm';
import { CommerceActivityFeatureValues, CommerceActivitySubjectTypeValues } from '@vritti/commerce-activities';
import { activityColumns, activityIndexes } from '@vritti/platform/activity/server';
import { activityPolicies, organizationIdColumn } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { activityActorTypeEnum, activityPlatformEnum, activitySubjectTypeEnum } from './enums';
import { importCharges } from './import-charges';
import { importConsignments } from './import-consignments';
import { importTariffs } from './import-tariffs';
import { importValueRules } from './import-value-rules';
import { properties } from './properties';
import { purchases } from './purchases';
import { taxClasses } from './tax-classes';
import { taxGroups } from './tax-groups';
import { uom } from './uom';
import { uomMeasures } from './uom-measures';

export const activitySubjects = {
  [CommerceActivitySubjectTypeValues.PURCHASE]: {
    table: purchases,
    id: purchases.id,
    name: purchases.purchaseNumber,
    scope: { siteId: purchases.siteId, purchasingOrganizationId: purchases.purchasingOrganizationId },
    feature: CommerceActivityFeatureValues.PURCHASES,
    ownerIs: 'purchasingOrgWithServedWrites',
  },
  [CommerceActivitySubjectTypeValues.UOM]: {
    table: uom,
    id: uom.id,
    name: sql`${uom.name} || ' (' || ${uom.symbol} || ')'`,
    scope: {},
    feature: CommerceActivityFeatureValues.UOM,
    ownerIs: 'organization',
  },
  [CommerceActivitySubjectTypeValues.UOM_DIMENSION]: {
    table: uomMeasures,
    id: uomMeasures.id,
    name: uomMeasures.name,
    scope: {},
    feature: CommerceActivityFeatureValues.UOM,
    ownerIs: 'organization',
  },
  [CommerceActivitySubjectTypeValues.PROPERTY]: {
    table: properties,
    id: properties.id,
    name: properties.name,
    scope: {},
    feature: CommerceActivityFeatureValues.PROPERTIES,
    ownerIs: 'organization',
  },
  [CommerceActivitySubjectTypeValues.IMPORT_CHARGE]: {
    table: importCharges,
    id: importCharges.id,
    name: importCharges.name,
    scope: {},
    feature: CommerceActivityFeatureValues.IMPORT_RULES,
    ownerIs: 'organization',
  },
  [CommerceActivitySubjectTypeValues.IMPORT_TARIFF]: {
    table: importTariffs,
    id: importTariffs.id,
    name: sql`coalesce(${importTariffs.commodityCode}, 'All goods')`,
    scope: {},
    feature: CommerceActivityFeatureValues.IMPORT_RULES,
    ownerIs: 'organization',
  },
  [CommerceActivitySubjectTypeValues.IMPORT_VALUE_RULE]: {
    table: importValueRules,
    id: importValueRules.id,
    name: sql`'Customs value (' || ${importValueRules.countryCode} || ')'`,
    scope: {},
    feature: CommerceActivityFeatureValues.IMPORT_RULES,
    ownerIs: 'organization',
  },
  [CommerceActivitySubjectTypeValues.IMPORT_CONSIGNMENT]: {
    table: importConsignments,
    id: importConsignments.id,
    name: importConsignments.consignmentNumber,
    scope: { legalEntityId: importConsignments.legalEntityId, siteId: importConsignments.siteId },
    feature: CommerceActivityFeatureValues.IMPORT_CONSIGNMENTS,
    ownerIs: 'siteDocument',
  },
  [CommerceActivitySubjectTypeValues.TAX_CLASS]: {
    table: taxClasses,
    id: taxClasses.id,
    name: taxClasses.name,
    scope: {},
    feature: CommerceActivityFeatureValues.TAX_CLASSES,
    ownerIs: 'organization',
  },
  [CommerceActivitySubjectTypeValues.TAX_GROUP]: {
    table: taxGroups,
    id: taxGroups.id,
    name: taxGroups.name,
    scope: {},
    feature: CommerceActivityFeatureValues.TAX_GROUPS,
    ownerIs: 'organization',
  },
} as const;

export const activities = commerceSchema.table(
  'activities',
  activityColumns({
    organizationId: organizationIdColumn(),
    subjectType: activitySubjectTypeEnum,
    actorType: activityActorTypeEnum,
    platform: activityPlatformEnum,
  }),
  (table) => [...activityIndexes('activities', table), ...activityPolicies({ table, subjects: activitySubjects })],
);

export type Activity = typeof activities.$inferSelect;
export type NewActivity = typeof activities.$inferInsert;
