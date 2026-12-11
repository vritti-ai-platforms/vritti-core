import { useQueryClient } from '@tanstack/react-query';
import { SITE_ORDERS } from '@vritti/commerce-permissions/orders';
import { Alert } from '@vritti/quantum-ui/Alert';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@vritti/quantum-ui/Card';
import { CopyButton } from '@vritti/quantum-ui/CopyButton';
import { cn } from '@vritti/quantum-ui/cn';
import { DetailField } from '@vritti/quantum-ui/DetailField';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useConfirm, useDialog, useFormatters } from '@vritti/quantum-ui/hooks';
import { Spinner } from '@vritti/quantum-ui/Spinner';
import { Check, ChevronRight, ExternalLink, FileText, Truck } from 'lucide-react';
import { Fragment, useEffect, useState } from 'react';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import {
  useCancelOrderShipment,
  useOrderPickList,
  useOrderShipping,
  useOrderShippingEstimates,
} from '@/hooks/site/orders';
import {
  isLiveShipment,
  type OrderCourierOption,
  type OrderDetail,
  type OrderPickList,
  type OrderShipment,
  type OrderShippingEstimates,
  type ShipmentAddress,
  type ShipmentStatus,
} from '@/schemas/orders';
import { CourierEstimatePrice, CourierLogo, courierLabel } from '../components/CourierEstimate';
import { OrderAmount } from '../components/OrderAmount';
import { DelhiveryShipmentDialog } from '../forms/DelhiveryShipmentDialog';
import { ShadowfaxShipmentDialog } from '../forms/ShadowfaxShipmentDialog';

// A courier takes a parcel back only before its rider has it
const CANCELLABLE: ShipmentStatus[] = ['PICKUP_PENDING'];

const SHIPMENT_STATUS_LABEL: Record<ShipmentStatus, string> = {
  PICKUP_PENDING: 'Pickup pending',
  IN_TRANSIT: 'In transit',
  OUT_FOR_DELIVERY: 'Out for delivery',
  DELIVERED: 'Delivered',
  DELIVERY_FAILED: 'Delivery failed',
  RETURNING: 'Returning',
  RETURNED: 'Returned',
  CANCELLED: 'Cancelled',
  LOST: 'Lost',
};

// The parcel's weight in grams from its items: each stock item's weight times how much of it the order needs
function calculatedWeight(pickList: OrderPickList | undefined): number {
  let grams = 0;
  for (const line of pickList?.lines ?? []) {
    for (const component of line.components) {
      if (component.weight !== null && component.requiredQuantity !== null) {
        grams += component.weight * component.requiredQuantity;
      }
    }
  }
  return Math.round(grams);
}

// The order's courier: the site's couriers and what each would charge while it waits for one, the booking once it
// has one
export const OrderCourier = ({ order, readOnly = false }: { order: OrderDetail; readOnly?: boolean }) => {
  const queryClient = useQueryClient();
  const shippingQuery = useOrderShipping(order.id);
  const shipping = shippingQuery.data;
  const live = shipping?.shipments.find(isLiveShipment);

  // Reading the shipping makes the server bring the order's status in step with its booking, when an earlier
  // booking or cancel left it behind. The order shown here was read before that, so it is read again
  const outOfStep =
    !!shipping && ((order.status === 'SHIPMENT_PENDING' && !!live) || (order.status === 'READY_FOR_PICKUP' && !live));
  useEffect(() => {
    if (outOfStep) invalidateWrites(queryClient, [Tables.orders]);
  }, [outOfStep, queryClient]);

  if (shippingQuery.isLoading || !shipping) {
    return (
      <Card>
        <CardContent className="flex justify-center py-8">
          <Spinner className="size-6 text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  const latest = shipping.shipments[0];
  if (latest && isLiveShipment(latest)) {
    const courier = shipping.couriers.find((option) => option.accountId === latest.accountId);
    return <BookedShipment order={order} shipment={latest} courier={courier} readOnly={readOnly} />;
  }

  // A courier is booked only while the order waits for one; past that there is nothing to show without a booking
  if (order.shipmentStatus !== 'PICKUP_PENDING') return null;

  if (shipping.couriers.length === 0) {
    return (
      <Alert
        variant="warning"
        title="No courier assigned"
        description="Assign a provider to this site in Logistics to ship this order."
      />
    );
  }
  if (!shipping.pickupAddress) {
    return (
      <Alert
        variant="warning"
        title="Site address incomplete"
        description={`Add this site's ${shipping.pickupMissing.join(', ')} in Vritti Cloud to book a courier.`}
      />
    );
  }
  return <CourierCards order={order} couriers={shipping.couriers} pickupAddress={shipping.pickupAddress} />;
};

interface CourierCardsProps {
  order: OrderDetail;
  couriers: OrderCourierOption[];
  pickupAddress: ShipmentAddress;
}

// The site's couriers as cards, each with what it would charge to carry this parcel. Pressing a card opens that
// courier's own form to raise the shipment
const CourierCards = ({ order, couriers, pickupAddress }: CourierCardsProps) => {
  const pickListQuery = useOrderPickList(order.id);
  // The couriers price the items' own weight, or half a kilo when the items have none
  const itemsGrams = calculatedWeight(pickListQuery.data) || undefined;
  const estimatesQuery = useOrderShippingEstimates(order.id, itemsGrams);
  const estimates = estimatesQuery.data;
  const shipmentDialog = useDialog();
  const [chosen, setChosen] = useState<OrderCourierOption | null>(null);

  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {couriers.map((courier) => (
          <CourierCard
            key={courier.accountId}
            courier={courier}
            estimates={estimates}
            isLoading={estimatesQuery.isLoading}
            onOpen={() => {
              setChosen(courier);
              shipmentDialog.open();
            }}
          />
        ))}
      </div>
      <Dialog
        handle={shipmentDialog}
        icon={Truck}
        title={chosen ? courierLabel(chosen) : 'Courier'}
        description={`Raise the shipment for ${order.orderNumber} with this courier.`}
        content={(close) =>
          chosen?.providerCode === 'shadowfax' ? (
            <ShadowfaxShipmentDialog
              order={order}
              courier={chosen}
              pickupAddress={pickupAddress}
              initialGrams={itemsGrams}
              onSuccess={close}
              onCancel={close}
            />
          ) : chosen?.providerCode === 'delhivery' ? (
            <DelhiveryShipmentDialog
              order={order}
              courier={chosen}
              pickupAddress={pickupAddress}
              initialGrams={itemsGrams}
              onSuccess={close}
              onCancel={close}
            />
          ) : null
        }
      />
    </>
  );
};

interface CourierCardProps {
  courier: OrderCourierOption;
  estimates: OrderShippingEstimates | undefined;
  isLoading: boolean;
  onOpen: () => void;
}

// One of the site's couriers with what it would charge for this parcel; pressing it opens the courier's form
const CourierCard = ({ courier, estimates, isLoading, onOpen }: CourierCardProps) => {
  const fmt = useFormatters();
  const estimate = estimates?.estimates.find((entry) => entry.accountId === courier.accountId);

  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        'flex items-center justify-between gap-4 rounded-xl border bg-card p-6 text-left shadow-sm transition-colors hover:border-foreground/30',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        estimate?.status === 'NOT_SERVICEABLE' && 'opacity-60',
      )}
    >
      <span className="flex min-w-0 flex-1 flex-col gap-2">
        <span className="font-medium text-sm">{courierLabel(courier)}</span>
        {isLoading ? (
          <Spinner className="size-4 text-muted-foreground" />
        ) : (
          <CourierEstimatePrice estimate={estimate} estimates={estimates} />
        )}
        {estimates?.pickupPincode && estimates.deliveryPincode && (
          <span className="text-muted-foreground text-xs">
            {estimates.pickupPincode} → {estimates.deliveryPincode} · {fmt.number(estimates.weightGrams / 1000).primary}{' '}
            kg · {estimates.paymentMode === 'COD' ? 'COD' : 'Prepaid'}
          </span>
        )}
      </span>
      <CourierLogo courier={courier} className="h-16 w-28" />
    </button>
  );
};

interface BookedShipmentProps {
  order: OrderDetail;
  shipment: OrderShipment;
  courier: OrderCourierOption | undefined;
  // True when the booking is only looked at, from a step the order has left
  readOnly: boolean;
}

// An address on one line, as the courier holds it
function addressLine(address: ShipmentAddress): string {
  return [address.name, address.line1, address.line2, address.city, address.state, address.pincode]
    .filter(Boolean)
    .join(', ');
}

// A booked parcel: who carries it, its tracking number, how far it has come, and cancelling it before pickup
const BookedShipment = ({ order, shipment, courier, readOnly }: BookedShipmentProps) => {
  const fmt = useFormatters();
  const confirm = useConfirm();
  const cancelMutation = useCancelOrderShipment();
  const name = courierLabel(
    courier ?? { providerCode: shipment.providerCode, label: shipment.providerCode, mode: shipment.mode },
  );

  // Asks before cancelling, since the courier drops the pickup at once
  const cancel = async () => {
    const confirmed = await confirm({
      title: 'Cancel pickup?',
      description: `${name} will not collect ${order.orderNumber}. You can book a courier again afterwards.`,
      confirmLabel: 'Cancel Pickup',
      variant: 'destructive',
    });
    if (confirmed) cancelMutation.mutate({ id: order.id, shipmentId: shipment.id });
  };

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          {courier && <CourierLogo courier={courier} className="h-12 w-20" />}
          <div className="flex flex-col gap-1.5">
            <CardTitle>Shipment</CardTitle>
            <CardDescription>{name}</CardDescription>
          </div>
        </div>
        <Badge variant="default">{SHIPMENT_STATUS_LABEL[shipment.status]}</Badge>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
          <DetailField
            label="AWB"
            type="string"
            value={
              shipment.awbNumber ? (
                <span className="flex items-center gap-1 font-mono">
                  {shipment.awbNumber}
                  <CopyButton value={shipment.awbNumber} label="Copy AWB" />
                </span>
              ) : null
            }
          />
          <DetailField label="Booked At" type="dateTime" value={shipment.bookedAt} />
          <DetailField label="Expected Delivery" type="date" value={shipment.expectedDeliveryAt} />
          <DetailField label="Weight" type="string" value={`${fmt.number(shipment.weightGrams / 1000).primary} kg`} />
          <DetailField
            label="Payment"
            type="string"
            value={
              shipment.paymentMode === 'COD' ? (
                <span>
                  COD, <OrderAmount minor={shipment.codAmount} currencyCode={order.currencyCode} /> to collect
                </span>
              ) : (
                'Prepaid'
              )
            }
          />
        </div>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <DetailField label="Pickup from" type="string" value={addressLine(shipment.pickupAddress)} />
          <DetailField label="Deliver to" type="string" value={addressLine(shipment.deliveryAddress)} />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {shipment.events.map((event, index) => (
            <Fragment key={event.id}>
              {index > 0 && <ChevronRight className="size-3 text-muted-foreground" />}
              <Badge variant={index === shipment.events.length - 1 ? 'default' : 'success'}>
                {index < shipment.events.length - 1 && <Check className="size-3" />}
                {event.providerStatusText ?? SHIPMENT_STATUS_LABEL[event.status]}
              </Badge>
            </Fragment>
          ))}
        </div>
        {(shipment.remarks || shipment.events.some((event) => event.remarks)) && (
          <div className="flex flex-col gap-1">
            {shipment.remarks && <p className="text-muted-foreground text-sm">{shipment.remarks}</p>}
            {shipment.events
              .filter((event) => event.remarks)
              .map((event) => (
                <p key={event.id} className="text-muted-foreground text-sm">
                  {event.remarks}
                </p>
              ))}
          </div>
        )}
        <div className="flex flex-wrap items-center justify-end gap-2">
          {!readOnly && CANCELLABLE.includes(shipment.status) && (
            <Button
              variant="outline"
              size="sm"
              className="text-destructive-ink"
              permission={SITE_ORDERS.edit}
              disabled={cancelMutation.isPending}
              onClick={cancel}
            >
              Cancel Pickup
            </Button>
          )}
          {shipment.labelUrl && (
            <Button variant="outline" size="sm" asChild>
              <a href={shipment.labelUrl} target="_blank" rel="noreferrer">
                <FileText className="size-4" /> Download Label
              </a>
            </Button>
          )}
          {shipment.trackingUrl && (
            <Button variant="outline" size="sm" asChild>
              <a href={shipment.trackingUrl} target="_blank" rel="noreferrer">
                <ExternalLink className="size-4" /> Tracking Page
              </a>
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
};
