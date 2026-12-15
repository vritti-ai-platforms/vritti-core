import { parseISO } from '@vritti/quantum-ui/date-fns';
import { useWorkspaceTimeZone } from '@vritti/quantum-ui/hooks';
import { isoTodayDate } from '@vritti/quantum-ui/timezone';

export function useLatestOrderDate(siteId?: string): Date {
  return parseISO(isoTodayDate(useWorkspaceTimeZone(siteId)));
}
