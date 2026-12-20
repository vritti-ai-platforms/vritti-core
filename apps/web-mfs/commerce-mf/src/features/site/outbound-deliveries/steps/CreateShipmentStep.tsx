import { Alert } from '@vritti/quantum-ui/Alert';
import { Button } from '@vritti/quantum-ui/Button';
import { Card } from '@vritti/quantum-ui/Card';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { Empty } from '@vritti/quantum-ui/Empty';
import { useConfirm, useDataDialog } from '@vritti/quantum-ui/hooks';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import { Package, PackageOpen, Truck } from 'lucide-react';
import {
  useCancelOutboundDeliveryShipment,
  useOutboundDeliveryShippingEstimates,
  useOutboundDeliveryShippingInStep,
} from '@/hooks/site/outbound-deliveries';
import {
  isLiveShipment,
  type OutboundDeliveryCourierEstimate,
  type OutboundDeliveryCourierOption,
  type OutboundDeliveryDetail,
  type OutboundDeliveryShipment,
  type ShipmentAddress,
  ShipmentProviderValues,
} from '@/schemas/outbound-deliveries';
import { courierLabel, courierName } from '../components/CourierEstimate';
import { CourierCard } from '../components/create-shipment/CourierCard';
import { CourierCardsSkeleton } from '../components/create-shipment/CourierCardsSkeleton';
import { DelhiveryShipmentDialog } from '../forms/create-shipment/DelhiveryShipmentDialog';
import { ShadowfaxShipmentDialog } from '../forms/create-shipment/ShadowfaxShipmentDialog';

// Shows the site's couriers and what each would charge for the delivery's packages, with the booked one marked
export const CreateShipmentStep = ({
  delivery,
  readOnly = false,
}: {
  delivery: OutboundDeliveryDetail;
  readOnly?: boolean;
}) => {
  const shippingQuery = useOutboundDeliveryShippingInStep(delivery);
  const shipping = shippingQuery.data;

  if (shippingQuery.isLoading || !shipping) return <CourierCardsSkeleton />;

  const latest = shipping.shipments[0];
  const booked = latest && isLiveShipment(latest) ? latest : null;
  if (!booked) {
    // A courier is booked only while the delivery waits for one; past that there is nothing to show without a booking
    if (delivery.shipmentStatus !== 'PICKUP_PENDING') return null;
    if (!shipping.pickupAddress) {
      return (
        <Alert
          variant="warning"
          title="Site address incomplete"
          description={`Add this site's ${shipping.pickupMissing.join(', ')} in Vritti Cloud to book a courier.`}
        />
      );
    }
  }
  if (shipping.couriers.length === 0) {
    return (
      <Alert
        variant="warning"
        title="No courier assigned"
        description="Assign a provider to this site in Logistics to ship this outbound delivery."
      />
    );
  }
  return (
    <CourierCards
      delivery={delivery}
      couriers={shipping.couriers}
      pickupAddress={shipping.pickupAddress}
      booked={booked}
      readOnly={readOnly}
    />
  );
};

interface CourierCardsProps {
  delivery: OutboundDeliveryDetail;
  couriers: OutboundDeliveryCourierOption[];
  pickupAddress: ShipmentAddress | null;
  booked: OutboundDeliveryShipment | null;
  readOnly: boolean;
}

// The courier with the lowest price, when two or more gave one
function cheapestAccountId(estimates: OutboundDeliveryCourierEstimate[]): string | null {
  const priced = estimates.filter((estimate) => estimate.status === 'ESTIMATED' && estimate.amount !== null);
  if (priced.length < 2) return null;
  return priced.reduce((lowest, estimate) => ((estimate.amount ?? 0) < (lowest.amount ?? 0) ? estimate : lowest))
    .accountId;
}

// The site's couriers as cards, each with what it would charge to carry the delivery's sealed packages. Create Pickup
// on a card opens the booking with that courier. Nothing is priced until every package is sealed
const CourierCards = ({ delivery, couriers, pickupAddress, booked, readOnly }: CourierCardsProps) => {
  const estimatesQuery = useOutboundDeliveryShippingEstimates(delivery.id);
  const estimates = estimatesQuery.data;
  // opened for the courier picked
  const shipmentDialog = useDataDialog<OutboundDeliveryCourierOption>();
  const confirm = useConfirm();
  const cancelMutation = useCancelOutboundDeliveryShipment();
  const bookedProvider = booked ? courierName(booked.providerCode) : null;
  const isCollected = !!booked && booked.status !== 'PICKUP_PENDING';

  // Asks before cancelling, since the courier drops the pickup at once
  const cancelBooking = () => {
    if (!booked) return;
    void confirm({
      title: 'Cancel pickup?',
      description: `${bookedProvider} will not collect ${delivery.deliveryNumber}. The packages stay packed, so you can create a pickup again with any courier.`,
      confirmLabel: 'Cancel Pickup',
      cancelLabel: 'Keep Pickup',
      variant: 'destructive',
      onConfirm: () => cancelMutation.mutateAsync({ id: delivery.id, shipmentId: booked.id }),
    });
  };

  if (estimatesQuery.isLoading) {
    return <CourierCardsSkeleton />;
  }
  if (!estimates) {
    return (
      <Alert
        variant="warning"
        title="Courier estimates not available"
        description="The couriers' prices for this outbound delivery could not be read."
        action={
          <Button
            variant="outline"
            size="sm"
            isLoading={estimatesQuery.isFetching}
            onClick={() => estimatesQuery.refetch()}
          >
            Try Again
          </Button>
        }
      />
    );
  }
  if (estimates.unsealedCount > 0) {
    return (
      <Card>
        <Empty
          icon={<PackageOpen />}
          iconColor="warning"
          title={`${pluralize('package', estimates.unsealedCount, true)} not sealed`}
          description="Seal every package in Packing before booking a courier. The couriers price the sealed packages."
        />
      </Card>
    );
  }
  if (estimates.packages.length === 0) {
    return (
      <Card>
        <Empty
          icon={<Package />}
          title="No packages yet"
          description="Pack the outbound delivery into a package in Packing before booking a courier."
        />
      </Card>
    );
  }

  const cheapestId = cheapestAccountId(estimates.estimates);

  return (
    <div className="flex flex-col gap-4">
      {isCollected && (
        <Alert
          variant="info"
          title={`${bookedProvider} picked up this outbound delivery`}
          description="The pickup can no longer be changed."
        />
      )}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {couriers.map((courier) => (
          <CourierCard
            key={courier.accountId}
            courier={courier}
            estimate={estimates.estimates.find((estimate) => estimate.accountId === courier.accountId)}
            estimates={estimates}
            isCheapest={courier.accountId === cheapestId}
            booked={booked}
            isCancelling={cancelMutation.isPending}
            readOnly={readOnly}
            onCancel={cancelBooking}
            onBook={() => shipmentDialog.open(courier)}
          />
        ))}
      </div>
      <Dialog
        handle={shipmentDialog}
        icon={Truck}
        title={courierLabel}
        description={`Book the pickup for ${delivery.deliveryNumber} with this courier.`}
        render={(close, chosen) => {
          const chosenEstimate = estimates.estimates.find((estimate) => estimate.accountId === chosen.accountId);
          if (!chosenEstimate || !pickupAddress) return null;
          const props = {
            delivery,
            courier: chosen,
            estimate: chosenEstimate,
            pickupAddress,
            onSuccess: close,
            onCancel: close,
          };
          switch (chosen.providerCode) {
            case ShipmentProviderValues.SHADOWFAX:
              return <ShadowfaxShipmentDialog {...props} />;
            case ShipmentProviderValues.DELHIVERY:
              return <DelhiveryShipmentDialog {...props} />;
            default:
              return null;
          }
        }}
      />
    </div>
  );
};
