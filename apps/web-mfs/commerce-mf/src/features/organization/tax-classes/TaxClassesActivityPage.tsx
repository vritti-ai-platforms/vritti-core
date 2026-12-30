import { CommerceActivityFeatureValues, featureActivitySlug } from '@vritti/commerce-activities';
import { ORG_TAX_CLASSES } from '@vritti/commerce-permissions/tax-classes';
import { FeatureActivityPage } from '@/components/activity/FeatureActivityPage';
import { TAX_CLASSES_ACTIVITY_KEY } from '@/hooks/organization/tax-classes';

// Shows what everyone did to the organization's tax classes and their group mappings
export const TaxClassesActivityPage = () => (
  <FeatureActivityPage
    title="Tax Classes Activity"
    description="Who added, changed, mapped and deleted tax classes"
    feedPath="commerce-api/org/tax-classes/activities"
    slug={featureActivitySlug('org', CommerceActivityFeatureValues.TAX_CLASSES)}
    queryKey={TAX_CLASSES_ACTIVITY_KEY}
    permission={ORG_TAX_CLASSES.activity.view}
    emptyDescription="Changes to tax classes and their group mappings show here."
  />
);
