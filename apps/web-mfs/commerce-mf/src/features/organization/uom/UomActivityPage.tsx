import { CommerceActivityFeatureValues, featureActivitySlug } from '@vritti/commerce-activities';
import { ORG_UOM } from '@vritti/commerce-permissions/uom';
import { FeatureActivityPage } from '@/components/activity/FeatureActivityPage';
import { UOM_ACTIVITY_KEY } from '@/hooks/organization/uom-measures/keys';

// Shows what everyone did to the organization's units and measures
export const UomActivityPage = () => (
  <FeatureActivityPage
    title="Units of Measure Activity"
    description="Who added, turned on, changed and removed units and measures"
    feedPath="commerce-api/org/uom/activities"
    slug={featureActivitySlug('org', CommerceActivityFeatureValues.UOM)}
    queryKey={UOM_ACTIVITY_KEY}
    permission={ORG_UOM.activity.view}
    emptyDescription="Changes to units and measures show here."
  />
);
