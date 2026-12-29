import { PageHeaderSkeleton } from '@vritti/quantum-ui/PageHeader';
import { TabsSkeleton } from '@vritti/quantum-ui/Tabs';

export const ImportConsignmentDetailPageSkeleton = () => (
  <div className="flex flex-col gap-6">
    <PageHeaderSkeleton showDescription showActions />
    <TabsSkeleton count={6} tabWidths={['w-20', 'w-20', 'w-20', 'w-24', 'w-24', 'w-20']} />
  </div>
);
