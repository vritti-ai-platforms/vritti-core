import { CommerceActivityFeatureValues, featureActivitySlug } from '@vritti/commerce-activities';
import { ORG_TAX_GROUPS } from '@vritti/commerce-permissions/tax-groups';
import { FeatureActivityPage } from '@/components/activity/FeatureActivityPage';
import { TAX_GROUPS_ACTIVITY_KEY } from '@/hooks/organization/tax-groups';

// Shows what everyone did to the organization's tax groups and their rates
export const TaxGroupsActivityPage = () => (
  <FeatureActivityPage
    title="Tax Groups Activity"
    description="Who added, changed and deleted tax groups and their rates"
    feedPath="commerce-api/org/tax-groups/activities"
    slug={featureActivitySlug('org', CommerceActivityFeatureValues.TAX_GROUPS)}
    queryKey={TAX_GROUPS_ACTIVITY_KEY}
    permission={ORG_TAX_GROUPS.activity.view}
    emptyDescription="Changes to tax groups and their rates show here."
  />
);
