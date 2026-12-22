import { COMMERCE_ACTIVITY_FEATURE_LABELS, COMMERCE_ACTIVITY_FEATURES } from '@vritti/commerce-activities';

export const COMMERCE_ACTIVITY_FEATURE_OPTIONS = COMMERCE_ACTIVITY_FEATURES.map((feature) => ({
  value: feature,
  label: COMMERCE_ACTIVITY_FEATURE_LABELS[feature],
}));
