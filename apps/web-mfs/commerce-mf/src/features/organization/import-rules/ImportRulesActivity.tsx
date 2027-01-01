import { CommerceActivityFeatureValues, featureActivitySlug } from '@vritti/commerce-activities';
import { FeatureActivity } from '@/components/activity/FeatureActivity';
import { IMPORT_RULES_ACTIVITY_KEY } from '@/hooks/organization/import-rules';

// Shows what everyone did to the organization's import rules
export const ImportRulesActivity = () => (
  <FeatureActivity
    feedPath="commerce-api/org/import-rules/activities"
    slug={featureActivitySlug('org', CommerceActivityFeatureValues.IMPORT_RULES)}
    queryKey={IMPORT_RULES_ACTIVITY_KEY}
    emptyDescription="Changes to import rules show here."
  />
);
