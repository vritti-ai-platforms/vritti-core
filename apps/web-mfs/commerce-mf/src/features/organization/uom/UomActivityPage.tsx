import { CommerceActivityFeatureValues, featureActivitySlug } from '@vritti/commerce-activities';
import { ORG_UOM } from '@vritti/commerce-permissions/uom';
import { FeatureActivityPage } from '@/components/activity/FeatureActivityPage';
import { UOM_ACTIVITY_KEY } from '@/hooks/organization/uom-dimensions/keys';

// Shows what everyone did to the organization's units and dimensions
export const UomActivityPage = () => (
  <FeatureActivityPage
    title="Units of Measure Activity"
    description="Who added, changed and deleted units and dimensions"
    feedPath="commerce-api/org/uom/activities"
    slug={featureActivitySlug('org', CommerceActivityFeatureValues.UOM)}
    queryKey={UOM_ACTIVITY_KEY}
    permission={ORG_UOM.activity.view}
    emptyDescription="Changes to units and dimensions show here."
  />
);
