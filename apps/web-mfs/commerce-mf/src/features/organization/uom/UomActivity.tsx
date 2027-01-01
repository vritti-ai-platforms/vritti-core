import { CommerceActivityFeatureValues, featureActivitySlug } from '@vritti/commerce-activities';
import { FeatureActivity } from '@/components/activity/FeatureActivity';
import { UOM_ACTIVITY_KEY } from '@/hooks/organization/uom-measures/keys';

// Shows what everyone did to the organization's units and measures
export const UomActivity = () => (
  <FeatureActivity
    feedPath="commerce-api/org/uom/activities"
    slug={featureActivitySlug('org', CommerceActivityFeatureValues.UOM)}
    queryKey={UOM_ACTIVITY_KEY}
    emptyDescription="Changes to units and measures show here."
  />
);
