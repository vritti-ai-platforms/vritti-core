import { CardSkeleton } from '@vritti/quantum-ui/Card';
import { PageHeaderSkeleton } from '@vritti/quantum-ui/PageHeader';
import { TabsSkeleton } from '@vritti/quantum-ui/Tabs';

export const LegalEntityProfilePageSkeleton = () => (
  <div className="flex flex-col gap-6">
    <PageHeaderSkeleton showDescription />
    <TabsSkeleton count={8} tabWidths={['w-20', 'w-24', 'w-32', 'w-20', 'w-24', 'w-20', 'w-32', 'w-28']} />
    <CardSkeleton />
  </div>
);
