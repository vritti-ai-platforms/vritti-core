import { CommerceActivityFeatureValues, featureActivitySlug } from '@vritti/commerce-activities';
import { FeatureActivity } from '@/components/activity/FeatureActivity';
import { TAX_CLASSES_ACTIVITY_KEY } from '@/hooks/organization/tax-classes';

// Shows what everyone did to the organization's tax classes and their group mappings
export const TaxClassesActivity = () => (
  <FeatureActivity
    feedPath="commerce-api/org/tax-classes/activities"
    slug={featureActivitySlug('org', CommerceActivityFeatureValues.TAX_CLASSES)}
    queryKey={TAX_CLASSES_ACTIVITY_KEY}
    emptyDescription="Changes to tax classes and their group mappings show here."
  />
);
