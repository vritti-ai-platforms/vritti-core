import { type CommerceActivity, isCommerceActivitySubjectType } from '@vritti/commerce-activities';
import type { ActivityEntryLook } from '@vritti/platform-ui';
import { History } from 'lucide-react';
import { activityEntryOf } from './entries';

// Shows one of commerce's activities with its record type's mapper, or its raw action for a type this app doesn't know
function entryOf(activity: CommerceActivity): ActivityEntryLook {
  const type = activity.subject.type;
  if (!isCommerceActivitySubjectType(type)) return { icon: <History />, message: activity.action };
  return activityEntryOf(type, activity);
}

// Shows a commerce activity on a feed spanning records: what was done, followed by the record as it was named then
export function commerceActivityEntry(activity: CommerceActivity): ActivityEntryLook {
  const entry = entryOf(activity);
  return {
    ...entry,
    message: (
      <>
        {entry.message} <span className="font-mono text-foreground">{activity.subject.name}</span>
      </>
    ),
  };
}
