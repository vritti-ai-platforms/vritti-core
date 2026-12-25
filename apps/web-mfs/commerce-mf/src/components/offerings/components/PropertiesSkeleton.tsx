import { Card, CardContent, CardHeader } from '@vritti/quantum-ui/Card';
import { Skeleton } from '@vritti/quantum-ui/Skeleton';

// Mirrors the property cards — same header row, value chips and spacing — so the list does not jump when the data lands
export const PropertiesSkeleton = () => (
  <div className="flex flex-col gap-3">
    {[0, 1, 2].map((key) => (
      <Card key={key}>
        <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
          <div className="flex flex-col gap-1.5">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-3 w-24" />
          </div>
          <Skeleton className="h-8 w-28" />
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Skeleton className="h-7 w-16 rounded-md" />
          <Skeleton className="h-7 w-20 rounded-md" />
        </CardContent>
      </Card>
    ))}
  </div>
);
