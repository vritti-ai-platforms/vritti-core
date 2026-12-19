import { CardSkeleton } from '@vritti/quantum-ui/Card';
import { PageHeaderSkeleton } from '@vritti/quantum-ui/PageHeader';

// Mirrors CustomerBillingDetailPage: the invoice card, seller and buyer side by side, the lines, then tax summary and totals
export const CustomerBillingDetailSkeleton = () => (
  <div className="flex flex-col gap-6">
    <PageHeaderSkeleton showDescription showActions />
    <CardSkeleton />
    <div className="grid grid-cols-2 gap-6">
      <CardSkeleton />
      <CardSkeleton />
    </div>
    <CardSkeleton />
    <div className="grid grid-cols-2 gap-6">
      <CardSkeleton />
      <CardSkeleton />
    </div>
  </div>
);
