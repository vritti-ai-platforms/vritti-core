import { sql } from '@vritti/api-sdk/drizzle-orm';
import { CommerceActivityFeatureValues, CommerceActivitySubjectTypeValues } from '@vritti/commerce-activities';
import { activityColumns, activityIndexes } from '@vritti/platform/activity/server';
import { activityPolicies, organizationIdColumn } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { activityActorTypeEnum, activityPlatformEnum, activitySubjectTypeEnum } from './enums';
import { properties } from './properties';
import { purchases } from './purchases';
import { uom } from './uom';
import { uomDimensions } from './uom-dimensions';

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
    table: uomDimensions,
    id: uomDimensions.id,
    name: uomDimensions.name,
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
