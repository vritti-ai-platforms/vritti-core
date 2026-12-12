import { Alert } from '@vritti/quantum-ui/Alert';
import { Skeleton } from '@vritti/quantum-ui/Skeleton';
import { TimelineAxis, TimelineTrack, type TimelineWindow } from '@vritti/quantum-ui/Timeline';
import type React from 'react';
import { toTimelineSegments } from '@/components/sourcing-rules/sourcingRuleBars';
import type { SourcingRulesChangePreview } from '@/schemas/sourcing-rules';

interface SourcingRuleChangePreviewProps {
  preview: SourcingRulesChangePreview | undefined;
  isLoading: boolean;
  window: TimelineWindow;
  today: string;
}

// What a change does, drawn: every supplier whose rules or place it alters, before and after on one month axis
export const SourcingRuleChangePreview: React.FC<SourcingRuleChangePreviewProps> = ({
  preview,
  isLoading,
  window,
  today,
}) => {
  if (isLoading && !preview) return <Skeleton className="h-24 w-full" />;
  if (!preview) return null;
  return (
    <div className="space-y-3">
      {preview.changes.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nothing changes.</p>
      ) : (
        <div className="rounded-lg border bg-muted/40 p-3">
          <div className="grid grid-cols-[8rem_1fr] items-center gap-x-3">
            <div />
            <div className="relative h-11 border-b">
              <TimelineAxis window={window} today={today} />
            </div>
            {preview.changes.map((change) => (
              <PreviewRows key={change.supplierId} change={change} window={window} today={today} />
            ))}
          </div>
        </div>
      )}
      {preview.notOrderableSupplierNames.length > 0 && (
        <Alert
          variant="warning"
          title="Not orderable yet"
          description={`No purchasing organization serving this site buys from ${preview.notOrderableSupplierNames.join(', ')} yet.`}
        />
      )}
    </div>
  );
};

function PreviewRows({
  change,
  window,
  today,
}: {
  change: SourcingRulesChangePreview['changes'][number];
  window: TimelineWindow;
  today: string;
}) {
  return (
    <>
      <div className="pt-2 text-sm font-medium">{change.supplierName}</div>
      <div />
      <div className="text-xs text-muted-foreground">Before</div>
      <TimelineTrack
        window={window}
        today={today}
        label={`${change.supplierName}, before`}
        segments={toTimelineSegments(change.before)}
        gapLabel="Not set"
      />
      <div className="text-xs text-muted-foreground">After</div>
      <TimelineTrack
        window={window}
        today={today}
        label={`${change.supplierName}, after`}
        segments={toTimelineSegments(change.after)}
        gapLabel="Not set"
      />
    </>
  );
}
