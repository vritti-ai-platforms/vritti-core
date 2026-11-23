import { DataTableSkeleton } from '@vritti/quantum-ui/DataTable';
import { PageHeaderSkeleton } from '@vritti/quantum-ui/PageHeader';

// The Purchase Items page while it loads: its header and the items table
export const PurchaseItemListSkeleton = () => (
  <div className="flex flex-col gap-6">
    <PageHeaderSkeleton showDescription />
    <DataTableSkeleton mode="page" columns={8} />
  </div>
);
