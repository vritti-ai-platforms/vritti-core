import { useMeasuredHeight } from '@vritti/quantum-ui/hooks';
import {
  type OutboundDeliveryDetail,
  type OutboundDeliveryStatus,
  OutboundDeliveryStatusValues,
} from '@/schemas/outbound-deliveries';
import { OutboundDeliveryStepActions } from '../components/OutboundDeliveryStepActions';
import { outboundDeliveryStatusStep } from '../components/outbound-delivery-flow';
import { CreateShipmentStep } from './CreateShipmentStep';
import { PackingStep } from './PackingStep';
import { ReadyForPickupStep } from './ReadyForPickupStep';
import { ShippedStep } from './ShippedStep';
import { WaitingStep } from './WaitingStep';

interface OutboundDeliveryStepViewProps {
  delivery: OutboundDeliveryDetail;
  // The status looked at on the bar: the one the delivery is on, or one behind it
  viewed: OutboundDeliveryStatus;
}

// Shows the view of the status looked at, with its actions disabled unless the delivery is on that status
export const OutboundDeliveryStepView = ({ delivery, viewed }: OutboundDeliveryStepViewProps) => {
  const isCurrent = viewed === outboundDeliveryStatusStep(delivery);
  // Fills the window at least on the courier and tracking steps, so what sits under them stays out of view while they load
  const fill = useMeasuredHeight<HTMLDivElement>({
    enabled: viewed === OutboundDeliveryStatusValues.PACKED || viewed === OutboundDeliveryStatusValues.SHIPPED,
  });

  switch (viewed) {
    case OutboundDeliveryStatusValues.WAITING:
      return (
        <WaitingStep
          delivery={delivery}
          actions={
            <OutboundDeliveryStepActions
              delivery={delivery}
              only={['START_PACKING']}
              disabled={!isCurrent}
              blocked={
                delivery.items.length === 0
                  ? { START_PACKING: 'The outbound delivery carries nothing yet.' }
                  : undefined
              }
            />
          }
        />
      );
    case OutboundDeliveryStatusValues.PACKING:
      return (
        <PackingStep
          delivery={delivery}
          editable={isCurrent}
          actions={
            <OutboundDeliveryStepActions
              delivery={delivery}
              only={['MARK_PACKED', 'HAND_OVER', 'UNDO_PICK_LIST']}
              disabled={!isCurrent}
            />
          }
        />
      );
    case OutboundDeliveryStatusValues.PACKED:
      return (
        <div ref={fill.ref} style={{ minHeight: fill.height }} className="flex flex-col gap-4">
          <OutboundDeliveryStepActions delivery={delivery} only={['UNDO_PACKING']} disabled={!isCurrent} />
          <CreateShipmentStep delivery={delivery} readOnly={!isCurrent} />
        </div>
      );
    case OutboundDeliveryStatusValues.READY_FOR_PICKUP:
      return <ReadyForPickupStep delivery={delivery} readOnly={!isCurrent} />;
    case OutboundDeliveryStatusValues.SHIPPED:
      return (
        <div ref={fill.ref} style={{ height: fill.height }}>
          <ShippedStep delivery={delivery} />
        </div>
      );
    default:
      return <div />;
  }
};
