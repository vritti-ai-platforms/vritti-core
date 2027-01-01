export const COMMERCE_ACTIVITY_SUBJECT_TYPES = [
  'PURCHASE',
  'UOM',
  'UOM_MEASURE',
  'PROPERTY',
  'IMPORT_CHARGE',
  'IMPORT_TARIFF',
  'IMPORT_VALUE_RULE',
  'IMPORT_CONSIGNMENT',
  'TAX_CLASS',
  'TAX_GROUP',
] as const;
export type CommerceActivitySubjectType = (typeof COMMERCE_ACTIVITY_SUBJECT_TYPES)[number];
export const CommerceActivitySubjectTypeValues = {
  PURCHASE: 'PURCHASE',
  UOM: 'UOM',
  UOM_MEASURE: 'UOM_MEASURE',
  PROPERTY: 'PROPERTY',
  IMPORT_CHARGE: 'IMPORT_CHARGE',
  IMPORT_TARIFF: 'IMPORT_TARIFF',
  IMPORT_VALUE_RULE: 'IMPORT_VALUE_RULE',
  IMPORT_CONSIGNMENT: 'IMPORT_CONSIGNMENT',
  TAX_CLASS: 'TAX_CLASS',
  TAX_GROUP: 'TAX_GROUP',
} as const satisfies Record<CommerceActivitySubjectType, CommerceActivitySubjectType>;

export const COMMERCE_ACTIVITY_FEATURES = [
  'purchases',
  'uom',
  'properties',
  'import-rules',
  'import-consignments',
  'tax-classes',
  'tax-groups',
] as const;
export type CommerceActivityFeature = (typeof COMMERCE_ACTIVITY_FEATURES)[number];
export const CommerceActivityFeatureValues = {
  PURCHASES: 'purchases',
  UOM: 'uom',
  PROPERTIES: 'properties',
  IMPORT_RULES: 'import-rules',
  IMPORT_CONSIGNMENTS: 'import-consignments',
  TAX_CLASSES: 'tax-classes',
  TAX_GROUPS: 'tax-groups',
} as const satisfies Record<string, CommerceActivityFeature>;

export const COMMERCE_ACTIVITY_FEATURE_OF_SUBJECT = {
  PURCHASE: CommerceActivityFeatureValues.PURCHASES,
  UOM: CommerceActivityFeatureValues.UOM,
  UOM_MEASURE: CommerceActivityFeatureValues.UOM,
  PROPERTY: CommerceActivityFeatureValues.PROPERTIES,
  IMPORT_CHARGE: CommerceActivityFeatureValues.IMPORT_RULES,
  IMPORT_TARIFF: CommerceActivityFeatureValues.IMPORT_RULES,
  IMPORT_VALUE_RULE: CommerceActivityFeatureValues.IMPORT_RULES,
  IMPORT_CONSIGNMENT: CommerceActivityFeatureValues.IMPORT_CONSIGNMENTS,
  TAX_CLASS: CommerceActivityFeatureValues.TAX_CLASSES,
  TAX_GROUP: CommerceActivityFeatureValues.TAX_GROUPS,
} as const satisfies Record<CommerceActivitySubjectType, CommerceActivityFeature>;

// The permission of its feature that shows a record of each type, which decides who is told when one changes
export const COMMERCE_ACTIVITY_VIEW_OF_SUBJECT = {
  PURCHASE: 'view',
  UOM: 'view',
  UOM_MEASURE: 'measures.view',
  PROPERTY: 'view',
  IMPORT_CHARGE: 'view',
  IMPORT_TARIFF: 'tariffs.view',
  IMPORT_VALUE_RULE: 'customs-value.view',
  IMPORT_CONSIGNMENT: 'view',
  TAX_CLASS: 'view',
  TAX_GROUP: 'view',
} as const satisfies Record<CommerceActivitySubjectType, string>;

export const COMMERCE_ACTIVITY_FEATURE_LABELS: Record<CommerceActivityFeature, string> = {
  purchases: 'Purchases',
  uom: 'Units of Measure',
  properties: 'Properties',
  'import-rules': 'Import Rules',
  'import-consignments': 'Import Consignments',
  'tax-classes': 'Tax Classes',
  'tax-groups': 'Tax Groups',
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
