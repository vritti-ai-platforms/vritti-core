import { Alert } from '@vritti/quantum-ui/Alert';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@vritti/quantum-ui/Card';
import { CopyButton } from '@vritti/quantum-ui/CopyButton';
import { cn } from '@vritti/quantum-ui/cn';
import { DetailField } from '@vritti/quantum-ui/DetailField';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { Progress } from '@vritti/quantum-ui/Progress';
import { Tabs } from '@vritti/quantum-ui/Tabs';
import { RefreshCw } from 'lucide-react';
import type React from 'react';
import type {
  OutboundDeliveryCourierOption,
  OutboundDeliveryShipment,
  OutboundDeliveryShipmentTracking,
  OutboundDeliveryShipmentTrackingPackage,
  ShipmentStatus,
} from '@/schemas/outbound-deliveries';
import { CourierLogo, courierName } from '../CourierEstimate';
import { CourierUpdateLine } from '../CourierUpdateLine';
import { SHIPMENT_STATUS_BADGE, SHIPMENT_STATUS_LABEL } from '../shipment-labels';

const PROGRESS_STEPS = ['Picked up', 'In transit', 'Out for delivery', 'Delivered'];

const PROGRESS_RANK: Partial<Record<ShipmentStatus, number>> = { IN_TRANSIT: 2, OUT_FOR_DELIVERY: 3, DELIVERED: 4 };

const OFF_COURSE: ShipmentStatus[] = ['DELIVERY_FAILED', 'RETURNING', 'RETURNED', 'LOST'];

const OFF_COURSE_TEXT: Partial<Record<ShipmentStatus, (provider: string) => string>> = {
  DELIVERY_FAILED: (provider) => `${provider} could not hand it to the customer.`,
  RETURNING: (provider) => `${provider} is bringing it back to the store.`,
  RETURNED: (provider) => `${provider} brought it back to the store.`,
  LOST: (provider) => `${provider} reports it lost.`,
};

// Counts the steps the package has passed, from the furthest its status or any of its updates reached
function stepsReached(pkg: OutboundDeliveryShipmentTrackingPackage): number {
  return Math.max(PROGRESS_RANK[pkg.status] ?? 0, ...pkg.events.map((event) => PROGRESS_RANK[event.status] ?? 0));
}

// Names what went off course for the package looked at, or for the shipment when the package itself is fine
function offCourse(
  tracking: OutboundDeliveryShipmentTracking,
  pkg: OutboundDeliveryShipmentTrackingPackage,
  provider: string,
): { title: string; description: string | undefined } | null {
  const isMultiPackage = tracking.packages.length > 1;
  if (OFF_COURSE.includes(pkg.status)) {
    const label = SHIPMENT_STATUS_LABEL[pkg.status];
    return {
      title: isMultiPackage ? `Package ${pkg.sequence}: ${label}` : label,
      description: OFF_COURSE_TEXT[pkg.status]?.(provider),
    };
  }
  if (!OFF_COURSE.includes(tracking.status)) return null;
  const others = tracking.packages.filter((other) => OFF_COURSE.includes(other.status));
  return {
    title: `Shipment: ${SHIPMENT_STATUS_LABEL[tracking.status]}`,
    description:
      others.length > 0
        ? `See ${others.map((other) => `Package ${other.sequence}`).join(', ')}.`
        : OFF_COURSE_TEXT[tracking.status]?.(provider),
  };
}

interface PackageTrackingProps {
  tracking: OutboundDeliveryShipmentTracking;
  pkg: OutboundDeliveryShipmentTrackingPackage;
  provider: string;
}

// Shows one package's way to the customer: what went off course, the steps it has passed, and the courier's updates newest first
const PackageTracking: React.FC<PackageTrackingProps> = ({ tracking, pkg, provider }) => {
  const fmt = useFormatters();
  const reached = stepsReached(pkg);
  const problem = offCourse(tracking, pkg, provider);
  const events = [...pkg.events].reverse();

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      {problem && <Alert variant="destructive" title={problem.title} description={problem.description} />}
      <div className="grid grid-cols-4 gap-2">
        {PROGRESS_STEPS.map((label, index) => {
          const isReached = index < reached;
          return (
            <div key={label} className="flex flex-col gap-1.5">
              <Progress
                variant={isReached ? 'success' : 'default'}
                value={isReached ? 100 : 0}
                aria-label={`${label}: ${isReached ? 'done' : 'not yet'}`}
              />
              <span className={cn('text-xs', isReached ? 'font-medium' : 'text-muted-foreground')}>{label}</span>
            </div>
          );
        })}
      </div>
      {!tracking.live ? (
        <p className="text-muted-foreground text-sm">Could not reach {provider}. Press Refresh to try again.</p>
      ) : events.length === 0 ? (
        <p className="text-muted-foreground text-sm">No updates from {provider} yet.</p>
      ) : (
        <ol className="flex min-h-0 flex-1 flex-col overflow-y-auto pt-1 pr-2 pl-1">
          {events.map((event, index) => {
            const isLast = index === events.length - 1;
            return (
              <li key={`${event.id}-${event.occurredAt}-${event.providerStatus}`} className="flex gap-4">
                <span className="flex w-3 shrink-0 flex-col items-center">
                  <span
                    className={cn(
                      'mt-1.5 size-2.5 shrink-0 rounded-full',
                      index === 0 ? 'bg-success ring-4 ring-success/20' : 'bg-border',
                    )}
                  />
                  {!isLast && <span className="mt-1.5 w-px flex-1 bg-border" />}
                </span>
                <span className={cn('w-36 shrink-0 text-muted-foreground text-sm', !isLast && 'pb-5')}>
                  {fmt.dateTime(event.occurredAt).primary}
                </span>
                <span className={cn('flex min-w-0 flex-col', !isLast && 'pb-5')}>
                  <span className="font-medium">{event.providerStatusText ?? SHIPMENT_STATUS_LABEL[event.status]}</span>
                  {event.location && <span className="text-muted-foreground text-sm">{event.location}</span>}
                  {event.remarks && <span className="text-muted-foreground text-sm">{event.remarks}</span>}
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
};

interface TrackingCardProps {
  shipment: OutboundDeliveryShipment;
  tracking: OutboundDeliveryShipmentTracking;
  courier: OutboundDeliveryCourierOption | undefined;
  isRefreshing: boolean;
  onRefresh: () => void;
}

// Shows where the delivery's shipment stands at its courier, with one tab per package when there are several
export const TrackingCard: React.FC<TrackingCardProps> = ({ shipment, tracking, courier, isRefreshing, onRefresh }) => {
  const fmt = useFormatters();
  const provider = courierName(shipment.providerCode);
  const isMultiPackage = tracking.packages.length > 1;

  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          {courier && <CourierLogo courier={courier} className="h-12 w-20" />}
          <div className="flex flex-col gap-1.5">
            <CardTitle>Tracking</CardTitle>
            <CardDescription>
              {tracking.live
                ? `From ${provider}, checked ${fmt.dateTime(tracking.checkedAt).primary}`
                : `Showing the status last received from ${provider}`}
            </CardDescription>
          </div>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <div className="flex items-center gap-2">
            <Badge variant={SHIPMENT_STATUS_BADGE[tracking.status]}>{SHIPMENT_STATUS_LABEL[tracking.status]}</Badge>
            <Button variant="outline" size="sm" isLoading={isRefreshing} onClick={onRefresh}>
              <RefreshCw className="size-4" /> Refresh
            </Button>
          </div>
          <CourierUpdateLine provider={provider} lastCourierUpdateAt={tracking.lastCourierUpdateAt} />
        </div>
      </CardHeader>
      <CardContent className="flex min-h-0 flex-1 flex-col gap-6">
        <div className="grid gap-6 sm:grid-cols-3">
          <DetailField
            label={isMultiPackage ? 'Master AWB' : 'AWB'}
            type="string"
            mono
            value={
              shipment.awbNumber ? (
                <span className="flex items-center gap-1">
                  {shipment.awbNumber}
                  <CopyButton value={shipment.awbNumber} label="Copy AWB" />
                </span>
              ) : null
            }
          />
          <DetailField label="Picked Up At" type="dateTime" value={tracking.pickedUpAt} />
          {tracking.deliveredAt ? (
            <DetailField label="Delivered At" type="dateTime" value={tracking.deliveredAt} />
          ) : (
            <DetailField label="Expected Delivery" type="date" value={tracking.expectedDeliveryAt} />
          )}
        </div>
        {isMultiPackage ? (
          <Tabs
            className="gap-4"
            tabs={tracking.packages.map((pkg) => ({
              value: String(pkg.sequence),
              label: `Package ${pkg.sequence}`,
              content: <PackageTracking tracking={tracking} pkg={pkg} provider={provider} />,
            }))}
          />
        ) : (
          tracking.packages.map((pkg) => (
            <PackageTracking key={pkg.sequence} tracking={tracking} pkg={pkg} provider={provider} />
          ))
        )}
      </CardContent>
    </Card>
  );
};
