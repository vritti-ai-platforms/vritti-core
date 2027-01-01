import { CommerceActivityFeatureValues, featureActivitySlug } from '@vritti/commerce-activities';
import { FeatureActivity } from '@/components/activity/FeatureActivity';
import { TAX_GROUPS_ACTIVITY_KEY } from '@/hooks/organization/tax-groups';

// Shows what everyone did to the organization's tax groups and their rates
export const TaxGroupsActivity = () => (
  <FeatureActivity
    feedPath="commerce-api/org/tax-groups/activities"
    slug={featureActivitySlug('org', CommerceActivityFeatureValues.TAX_GROUPS)}
    queryKey={TAX_GROUPS_ACTIVITY_KEY}
    emptyDescription="Changes to tax groups and their rates show here."
  />
);
