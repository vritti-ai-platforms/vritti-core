import { DataTableSkeleton } from '@vritti/quantum-ui/DataTable';
import { PageHeaderSkeleton } from '@vritti/quantum-ui/PageHeader';

// The Add Items page while it loads: its header and the candidates table
export const AddPurchaseItemsSkeleton = () => (
  <div className="flex flex-col gap-6">
    <PageHeaderSkeleton showDescription showActions />
    <DataTableSkeleton mode="page" columns={6} />
  </div>
);
