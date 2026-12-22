import { type CommerceActivityParamsByAction, USER_ACTIVITY_SLUG } from '@vritti/commerce-activities';
import { ActivityTab } from '@vritti/platform-ui';
import { SelectFilter } from '@vritti/quantum-ui/Select';
import type { FilterCondition } from '@vritti/quantum-ui/types/conditions';
import type React from 'react';
import { commerceActivityEntry } from '@/components/activity/commerceActivityEntry';
import { COMMERCE_ACTIVITY_FEATURE_OPTIONS } from '@/schemas/activities';

const FEATURE_FIELD = 'feature';

const USER_ACTIVITY_KEY = ['commerce', 'user-activity'] as const;

// Returns the features a feed's saved conditions show, none when it shows every feature
function featuresOf(conditions: FilterCondition[]): string[] {
  const condition = conditions.find((entry) => entry.field === FEATURE_FIELD);
  return condition && Array.isArray(condition.value) ? condition.value.map(String) : [];
}

// Returns the saved condition for the features picked, or null to clear it when none are
function featureCondition(value: string | number | string[] | undefined): FilterCondition | null {
  if (!Array.isArray(value) || value.length === 0) return null;
  return { field: FEATURE_FIELD, operator: 'isAnyOf', value };
}

// Shows the signed-in user's own commerce activity in the records this workspace reads, filterable by feature
export const UserActivity: React.FC = () => (
  <ActivityTab<CommerceActivityParamsByAction>
    feedPath="account/activities/commerce"
    slug={USER_ACTIVITY_SLUG}
    queryKey={USER_ACTIVITY_KEY}
    entryOf={commerceActivityEntry}
    emptyDescription="What you change in commerce shows here."
    renderFilters={({ conditions, setFilter }) => (
      <SelectFilter
        name={FEATURE_FIELD}
        label="Feature"
        placeholder="All features"
        options={COMMERCE_ACTIVITY_FEATURE_OPTIONS}
        multiple
        value={featuresOf(conditions)}
        onChange={(result) => setFilter(FEATURE_FIELD, featureCondition(result?.value))}
      />
    )}
  />
);
