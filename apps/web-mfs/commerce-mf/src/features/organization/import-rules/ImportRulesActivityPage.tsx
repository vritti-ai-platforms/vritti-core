import { CommerceActivityFeatureValues, featureActivitySlug } from '@vritti/commerce-activities';
import { ORG_IMPORT_RULES } from '@vritti/commerce-permissions/import-rules';
import { FeatureActivityPage } from '@/components/activity/FeatureActivityPage';
import { IMPORT_RULES_ACTIVITY_KEY } from '@/hooks/organization/import-rules';

// Shows what everyone did to the organization's import rules
export const ImportRulesActivityPage = () => (
  <FeatureActivityPage
    title="Import Rules Activity"
    description="Who added, changed and deleted charges, tariffs and customs value rules"
    feedPath="commerce-api/org/import-rules/activities"
    slug={featureActivitySlug('org', CommerceActivityFeatureValues.IMPORT_RULES)}
    queryKey={IMPORT_RULES_ACTIVITY_KEY}
    permission={ORG_IMPORT_RULES.activity.view}
    emptyDescription="Changes to import rules show here."
  />
);
