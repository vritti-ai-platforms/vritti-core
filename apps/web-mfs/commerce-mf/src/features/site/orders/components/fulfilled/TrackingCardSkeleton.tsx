import { Card, CardContent, CardHeader } from '@vritti/quantum-ui/Card';
import { Skeleton } from '@vritti/quantum-ui/Skeleton';

const UPDATES = ['latest', 'earlier', 'first'];

// Stands in for the tracking card while the shipment is read and its courier asked where it is
export const TrackingCardSkeleton = () => (
  <Card>
    <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4">
      <div className="flex items-center gap-4">
        <Skeleton className="h-12 w-20" />
        <div className="flex flex-col gap-2">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-4 w-56" />
        </div>
      </div>
      <div className="flex flex-col items-end gap-1.5">
        <div className="flex items-center gap-2">
          <Skeleton className="h-6 w-24" />
          <Skeleton className="h-8 w-24" />
        </div>
        <Skeleton className="h-4 w-64" />
      </div>
    </CardHeader>
    <CardContent className="flex flex-col gap-6">
      <div className="grid gap-6 sm:grid-cols-3">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-4 gap-2">
          {['picked-up', 'in-transit', 'out-for-delivery', 'delivered'].map((step) => (
            <div key={step} className="flex flex-col gap-1.5">
              <Skeleton className="h-2 w-full" />
              <Skeleton className="h-4 w-20" />
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-5">
          {UPDATES.map((update) => (
            <div key={update} className="flex gap-4">
              <Skeleton className="size-3 rounded-full" />
              <Skeleton className="h-4 w-32" />
              <div className="flex flex-col gap-2">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-4 w-56" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </CardContent>
  </Card>
);
