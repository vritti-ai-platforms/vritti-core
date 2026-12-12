import { DataTableSkeleton } from '@vritti/quantum-ui/DataTable';
import { PageHeaderSkeleton } from '@vritti/quantum-ui/PageHeader';

// The order detail while it loads: header, step bar and the viewed step's table
export const OrderDetailPageSkeleton = () => (
  <div className="flex flex-col gap-6">
    <PageHeaderSkeleton showDescription showActions showStepper stepperMode="collapsed" />
    <DataTableSkeleton mode="stepper" columns={5} />
  </div>
);

// The order's payments page while it loads
export const OrderPaymentsPageSkeleton = () => (
  <div className="flex flex-col gap-6">
    <PageHeaderSkeleton showDescription />
    <DataTableSkeleton mode="page" columns={5} />
  </div>
);
