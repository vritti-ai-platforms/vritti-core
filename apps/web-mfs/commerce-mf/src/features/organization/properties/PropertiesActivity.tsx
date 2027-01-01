import { CommerceActivityFeatureValues, featureActivitySlug } from '@vritti/commerce-activities';
import { FeatureActivity } from '@/components/activity/FeatureActivity';
import { PROPERTIES_ACTIVITY_KEY } from '@/hooks/organization/properties';

// Shows what everyone did to the organization's properties
export const PropertiesActivity = () => (
  <FeatureActivity
    feedPath="commerce-api/org/properties/activities"
    slug={featureActivitySlug('org', CommerceActivityFeatureValues.PROPERTIES)}
    queryKey={PROPERTIES_ACTIVITY_KEY}
    emptyDescription="Changes to properties show here."
  />
);
