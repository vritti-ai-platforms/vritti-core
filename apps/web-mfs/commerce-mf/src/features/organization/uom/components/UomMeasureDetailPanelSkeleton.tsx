import { CompactTableSkeleton } from '@vritti/quantum-ui/DataTable';
import { Skeleton } from '@vritti/quantum-ui/Skeleton';

// Loading content for the measure detail panel: its name and description, then its units
export const UomMeasureDetailPanelSkeleton = () => (
  <div className="space-y-6">
    <div className="space-y-1.5">
      <Skeleton className="h-7 w-40" />
      <Skeleton className="h-4 w-56" />
    </div>
    <CompactTableSkeleton
      rows={6}
      actions
      columns={[
        { headerWidth: 'w-8', cellWidth: 'w-9' },
        { headerWidth: 'w-16', cellWidth: 'w-28' },
        { headerWidth: 'w-16', cellWidth: 'w-10' },
        { headerWidth: 'w-12', cellWidth: 'w-24' },
      ]}
    />
  </div>
);
