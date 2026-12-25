import { CommerceActivityFeatureValues, featureActivitySlug } from '@vritti/commerce-activities';
import { ORG_PROPERTIES } from '@vritti/commerce-permissions/properties';
import { FeatureActivityPage } from '@/components/activity/FeatureActivityPage';
import { PROPERTIES_ACTIVITY_KEY } from '@/hooks/organization/properties';

// Shows what everyone did to the organization's properties
export const PropertiesActivityPage = () => (
  <FeatureActivityPage
    title="Properties Activity"
    description="Who added, changed and deleted properties and their values"
    feedPath="commerce-api/org/properties/activities"
    slug={featureActivitySlug('org', CommerceActivityFeatureValues.PROPERTIES)}
    queryKey={PROPERTIES_ACTIVITY_KEY}
    permission={ORG_PROPERTIES.activity.view}
    emptyDescription="Changes to properties show here."
  />
);
