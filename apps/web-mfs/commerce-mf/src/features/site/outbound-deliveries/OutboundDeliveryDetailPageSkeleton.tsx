import { DataTableSkeleton } from '@vritti/quantum-ui/DataTable';
import { PageHeaderSkeleton } from '@vritti/quantum-ui/PageHeader';

// The delivery detail while it loads: header, step bar and the viewed step's table
export const OutboundDeliveryDetailPageSkeleton = () => (
  <div className="flex flex-col gap-6">
    <PageHeaderSkeleton showDescription showActions showStepper stepperMode="collapsed" />
    <DataTableSkeleton mode="stepper" columns={5} />
  </div>
);
