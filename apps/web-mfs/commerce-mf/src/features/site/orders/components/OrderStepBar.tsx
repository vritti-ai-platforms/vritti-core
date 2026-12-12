import type { StepProgressIndicatorProps } from '@vritti/quantum-ui/StepProgressIndicator';
import { ClipboardList, PackageCheck, PackageOpen, Truck, Undo2 } from 'lucide-react';
import type React from 'react';
import type { OrderData, OrderStatus } from '@/schemas/orders';
import { isCancelled, orderStatusStep, orderStatusSteps } from './order-flow';
import { ORDER_STATUS } from './order-labels';

type OrderStepperProps = Pick<
  StepProgressIndicatorProps,
  'steps' | 'currentStep' | 'selectedStep' | 'isStepClickable' | 'onStepClick'
>;

const STATUS_ICONS: Partial<Record<OrderStatus, React.ReactNode>> = {
  UNFULFILLED: <ClipboardList className="size-4" />,
  PACKING_IN_PROGRESS: <PackageOpen className="size-4" />,
  SHIPMENT_PENDING: <PackageCheck className="size-4" />,
  READY_FOR_PICKUP: <Truck className="size-4" />,
  FULFILLED: <PackageCheck className="size-4" />,
  PARTIALLY_FULFILLED: <PackageCheck className="size-4" />,
  RETURN_INITIATED: <Undo2 className="size-4" />,
  RETURNED: <Undo2 className="size-4" />,
};

// Builds the page header's stepper from the order: one step per status it walks, the one it is on and those behind it open their view
export function orderStepperProps(
  order: OrderData,
  viewed: OrderStatus,
  onView: (status: OrderStatus) => void,
): OrderStepperProps {
  const steps = orderStatusSteps(order);
  const currentIndex = steps.indexOf(orderStatusStep(order));
  // On its last step the order has nothing left to walk, so every step reads as done
  const isDone = currentIndex === steps.length - 1 && !isCancelled(order);

  return {
    steps: steps.map((status) => ({ label: ORDER_STATUS[status].label, icon: STATUS_ICONS[status] })),
    currentStep: isDone ? steps.length + 1 : currentIndex + 1,
    selectedStep: steps.indexOf(viewed) + 1,
    isStepClickable: (step) => step - 1 <= currentIndex,
    onStepClick: (step) => onView(steps[step - 1]),
  };
}
