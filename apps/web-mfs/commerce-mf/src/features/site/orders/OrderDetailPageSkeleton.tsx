import { DataTableSkeleton } from '@vritti/quantum-ui/DataTable';
import { PageHeaderSkeleton } from '@vritti/quantum-ui/PageHeader';

// The order detail while it loads: header and its items
export const OrderDetailPageSkeleton = () => (
  <div className="flex flex-col gap-6">
    <PageHeaderSkeleton showDescription showActions />
    <DataTableSkeleton mode="stepper" columns={7} />
  </div>
);

// The order's payments page while it loads
export const OrderPaymentsPageSkeleton = () => (
  <div className="flex flex-col gap-6">
    <PageHeaderSkeleton showDescription />
    <DataTableSkeleton mode="page" columns={5} />
  </div>
);
