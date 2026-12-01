import { DataTableSkeleton } from '@vritti/quantum-ui/DataTable';
import { PageHeaderSkeleton } from '@vritti/quantum-ui/PageHeader';
import { Skeleton } from '@vritti/quantum-ui/Skeleton';
import { Fragment } from 'react';

const STEP_COUNT = 7;

// The order detail while it loads: header, step bar and the viewed step's table
export const OrderDetailPageSkeleton = () => (
  <div className="flex flex-col gap-6">
    <PageHeaderSkeleton showDescription showActions />
    <div className="flex w-full items-start justify-between">
      {Array.from({ length: STEP_COUNT }).map((_, stepIndex) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: <static skeleton list>
        <Fragment key={`step-${stepIndex}`}>
          {stepIndex > 0 && <Skeleton className="mx-4 mt-4 h-0.5 flex-1" />}
          <div className="flex flex-col items-center gap-2">
            <Skeleton className="size-8 rounded-full" />
            <Skeleton className="h-3 w-16" />
          </div>
        </Fragment>
      ))}
    </div>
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
