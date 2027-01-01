import type { CommerceActivityParamsByAction } from '@vritti/commerce-activities';
import { ActivityTab, type ActivityTabProps } from '@vritti/platform-ui';
import type React from 'react';
import { commerceActivityEntry } from '@/components/activity/commerceActivityEntry';

type FeatureActivityProps = Pick<
  ActivityTabProps<CommerceActivityParamsByAction>,
  'feedPath' | 'slug' | 'queryKey' | 'emptyDescription'
>;

// Shows what everyone did in one feature's records, newest first. A page gives it to its header's `activity`, which opens
// it in a drawer
export const FeatureActivity: React.FC<FeatureActivityProps> = (props) => (
  <ActivityTab<CommerceActivityParamsByAction> {...props} entryOf={commerceActivityEntry} />
);
