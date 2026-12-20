import { Card, CardContent, CardHeader } from '@vritti/quantum-ui/Card';
import { Skeleton } from '@vritti/quantum-ui/Skeleton';

const CourierCardSkeleton = () => (
  <Card>
    <CardHeader className="flex flex-row items-center gap-4">
      <Skeleton className="h-12 w-20" />
      <div className="flex flex-col gap-2">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-4 w-24" />
      </div>
    </CardHeader>
    <CardContent className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-8 w-32" />
      </div>
      <div className="grid grid-cols-2 gap-x-6 gap-y-4">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
      <Skeleton className="h-40 w-full" />
      <div className="flex items-center justify-between gap-4 border-t pt-6">
        <Skeleton className="h-4 w-36" />
        <Skeleton className="h-9 w-36" />
      </div>
    </CardContent>
  </Card>
);

// Stands in for the courier cards while the couriers and their prices are read
export const CourierCardsSkeleton = () => (
  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
    <CourierCardSkeleton />
    <CourierCardSkeleton />
  </div>
);
