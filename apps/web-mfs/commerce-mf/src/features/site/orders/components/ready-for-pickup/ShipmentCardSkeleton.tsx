import { Card, CardContent, CardHeader } from '@vritti/quantum-ui/Card';
import { Skeleton } from '@vritti/quantum-ui/Skeleton';

// Stands in for the booked shipment's card while the shipment is read
export const ShipmentCardSkeleton = () => (
  <Card>
    <CardHeader className="flex flex-row items-start justify-between gap-4">
      <div className="flex items-center gap-4">
        <Skeleton className="h-12 w-20" />
        <div className="flex flex-col gap-2">
          <Skeleton className="h-5 w-28" />
          <Skeleton className="h-4 w-40" />
        </div>
      </div>
      <div className="flex flex-col items-end gap-1.5">
        <div className="flex items-center gap-2">
          <Skeleton className="h-6 w-28" />
          <Skeleton className="h-8 w-24" />
        </div>
        <Skeleton className="h-4 w-64" />
      </div>
    </CardHeader>
    <CardContent className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-x-6 gap-y-4 md:grid-cols-4">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
      <Skeleton className="h-32 w-full" />
      <div className="flex items-center justify-between gap-4 border-t pt-6">
        <Skeleton className="h-4 w-64" />
        <Skeleton className="h-9 w-36" />
      </div>
    </CardContent>
  </Card>
);
