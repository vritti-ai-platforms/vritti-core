import type { StepProgressIndicatorProps } from '@vritti/quantum-ui/StepProgressIndicator';
import { ClipboardList, PackageCheck, PackageOpen, Truck } from 'lucide-react';
import type React from 'react';
import { OUTBOUND_DELIVERY_STATUS } from '@/components/outbound-deliveries/outbound-delivery-labels';
import {
  type OutboundDeliveryData,
  type OutboundDeliveryStatus,
  OutboundDeliveryStatusValues,
} from '@/schemas/outbound-deliveries';
import { outboundDeliveryStatusStep, outboundDeliveryStatusSteps } from './outbound-delivery-flow';

type OutboundDeliveryStepperProps = Pick<
  StepProgressIndicatorProps,
  'steps' | 'currentStep' | 'selectedStep' | 'isStepClickable' | 'onStepClick'
>;

const STATUS_ICONS: Partial<Record<OutboundDeliveryStatus, React.ReactNode>> = {
  WAITING: <ClipboardList className="size-4" />,
  PACKING: <PackageOpen className="size-4" />,
  PACKED: <PackageCheck className="size-4" />,
  READY_FOR_PICKUP: <Truck className="size-4" />,
  SHIPPED: <PackageCheck className="size-4" />,
};

// Builds the page header's stepper from the delivery: one step per status it walks, the one it is on and those behind it open their view
export function outboundDeliveryStepperProps(
  delivery: OutboundDeliveryData,
  viewed: OutboundDeliveryStatus,
  onView: (status: OutboundDeliveryStatus) => void,
): OutboundDeliveryStepperProps {
  const steps = outboundDeliveryStatusSteps(delivery);
  const currentIndex = steps.indexOf(outboundDeliveryStatusStep(delivery));
  // Once shipped the delivery has nothing left to walk, so every step reads as done
  const isDone = delivery.status === OutboundDeliveryStatusValues.SHIPPED;

  return {
    steps: steps.map((status) => ({ label: OUTBOUND_DELIVERY_STATUS[status].label, icon: STATUS_ICONS[status] })),
    currentStep: isDone ? steps.length + 1 : currentIndex + 1,
    selectedStep: steps.indexOf(viewed) + 1,
    isStepClickable: (step) => step - 1 <= currentIndex,
    onStepClick: (step) => onView(steps[step - 1]),
  };
}
