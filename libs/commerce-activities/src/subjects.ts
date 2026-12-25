export const COMMERCE_ACTIVITY_SUBJECT_TYPES = ['PURCHASE', 'UOM', 'UOM_DIMENSION', 'PROPERTY'] as const;
export type CommerceActivitySubjectType = (typeof COMMERCE_ACTIVITY_SUBJECT_TYPES)[number];
export const CommerceActivitySubjectTypeValues = {
  PURCHASE: 'PURCHASE',
  UOM: 'UOM',
  UOM_DIMENSION: 'UOM_DIMENSION',
  PROPERTY: 'PROPERTY',
} as const satisfies Record<CommerceActivitySubjectType, CommerceActivitySubjectType>;

export const COMMERCE_ACTIVITY_FEATURES = ['purchases', 'uom', 'properties'] as const;
export type CommerceActivityFeature = (typeof COMMERCE_ACTIVITY_FEATURES)[number];
export const CommerceActivityFeatureValues = {
  PURCHASES: 'purchases',
  UOM: 'uom',
  PROPERTIES: 'properties',
} as const satisfies Record<string, CommerceActivityFeature>;

export const COMMERCE_ACTIVITY_FEATURE_OF_SUBJECT = {
  PURCHASE: CommerceActivityFeatureValues.PURCHASES,
  UOM: CommerceActivityFeatureValues.UOM,
  UOM_DIMENSION: CommerceActivityFeatureValues.UOM,
  PROPERTY: CommerceActivityFeatureValues.PROPERTIES,
} as const satisfies Record<CommerceActivitySubjectType, CommerceActivityFeature>;

export const COMMERCE_ACTIVITY_FEATURE_LABELS: Record<CommerceActivityFeature, string> = {
  purchases: 'Purchases',
  uom: 'Units of Measure',
  properties: 'Properties',
};

export const COMMERCE_ACTIVITY_SCOPES = ['org', 'le', 'po', 'site'] as const;
export type CommerceActivityScope = (typeof COMMERCE_ACTIVITY_SCOPES)[number];

export const USER_ACTIVITY_SLUG = 'commerce-user-activity';

export interface CommerceActivitySubject<TType extends CommerceActivitySubjectType = CommerceActivitySubjectType> {
  type: TType;
  id: string;
}

// Returns the saved-state slug of a feature's activity feed in a scope, e.g. commerce-org-uom-activity
export function featureActivitySlug(scope: CommerceActivityScope, feature: CommerceActivityFeature): string {
  return `commerce-${scope}-${feature}-activity`;
}

// Returns whether a string is one of the record types commerce records activities of
export function isCommerceActivitySubjectType(value: string): value is CommerceActivitySubjectType {
  return (COMMERCE_ACTIVITY_SUBJECT_TYPES as readonly string[]).includes(value);
}
