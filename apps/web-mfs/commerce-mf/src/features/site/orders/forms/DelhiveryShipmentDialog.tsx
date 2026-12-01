import { Button } from '@vritti/quantum-ui/Button';
import { DatePicker } from '@vritti/quantum-ui/DatePicker';
import { DetailField } from '@vritti/quantum-ui/DetailField';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useCreateOrderShipment } from '@/hooks/site/orders';
import {
  type DelhiveryShipmentFormData,
  delhiveryShipmentSchema,
  formatOrderAddress,
  type OrderCourierOption,
  type OrderDetail,
  type ShipmentAddress,
  toDelhiveryShipmentPayload,
} from '@/schemas/orders';
import { useWeightEstimate, WeightEstimateResult } from '../components/CourierEstimate';
import { OrderAmount } from '../components/OrderAmount';

interface DelhiveryShipmentDialogProps {
  order: OrderDetail;
  courier: OrderCourierOption;
  pickupAddress: ShipmentAddress;
  // The weight the courier's card was priced at, in grams
  initialGrams: number | undefined;
  onSuccess: () => void;
  onCancel: () => void;
}

// Raises the order's shipment with Delhivery: the parcel's weight and size, and when Delhivery should collect it.
// Delhivery collects only when asked, and registers the site as a pickup place the first time it ships from it
export const DelhiveryShipmentDialog: React.FC<DelhiveryShipmentDialogProps> = ({
  order,
  courier,
  pickupAddress,
  initialGrams,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<DelhiveryShipmentFormData>({
    resolver: zodResolver(delhiveryShipmentSchema),
    defaultValues: {
      weightKg: initialGrams ? Number((initialGrams / 1000).toFixed(2)) : undefined,
      lengthCm: undefined,
      widthCm: undefined,
      heightCm: undefined,
      pickupDate: '',
      pickupTime: '',
      pickupEmail: '',
    },
  });
  const createMutation = useCreateOrderShipment({ onSuccess });
  const weightEstimate = useWeightEstimate(order.id, courier.accountId, initialGrams, async () =>
    (await form.trigger('weightKg')) ? form.getValues('weightKg') : null,
  );
  const isCod = order.paymentStatus === 'COD';

  return (
    <Form
      form={form}
      mutation={createMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ id: order.id, data: toDelhiveryShipmentPayload(courier.accountId, data) })}
    >
      <div className="flex items-start gap-3">
        <div className="flex-1">
          <TextField name="weightKg" label="Parcel weight (kg)" type="number" step="0.01" placeholder="e.g. 0.8" />
        </div>
        <Button
          type="button"
          variant="outline"
          className="mt-7"
          isLoading={weightEstimate.isChecking}
          onClick={weightEstimate.check}
        >
          Check
        </Button>
      </div>
      <WeightEstimateResult {...weightEstimate} />
      <div className="grid grid-cols-3 gap-3">
        <TextField name="lengthCm" label="Length (cm)" type="number" placeholder="Optional" />
        <TextField name="widthCm" label="Width (cm)" type="number" placeholder="Optional" />
        <TextField name="heightCm" label="Height (cm)" type="number" placeholder="Optional" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <DatePicker name="pickupDate" label="Pickup date" />
        <TextField name="pickupTime" label="Pickup time" type="time" />
      </div>
      <TextField
        name="pickupEmail"
        label="Pickup contact email"
        type="email"
        placeholder="Optional"
        description="Needed the first time this site ships with Delhivery, to register it as a pickup place."
      />
      <DetailField
        label="Pickup from"
        type="string"
        value={[
          pickupAddress.name,
          pickupAddress.line1,
          pickupAddress.line2,
          `${pickupAddress.city}, ${pickupAddress.state} ${pickupAddress.pincode}`,
        ]
          .filter(Boolean)
          .join(', ')}
      />
      <DetailField
        label="Deliver to"
        type="string"
        value={[order.customerName, formatOrderAddress(order.shipmentAddress)].filter(Boolean).join(', ') || null}
      />
      <DetailField
        label="Payment"
        type="string"
        value={
          isCod ? (
            <>
              COD, <OrderAmount minor={order.totalAmount} currencyCode={order.currencyCode} /> to collect
            </>
          ) : (
            'Prepaid'
          )
        }
      />
      <DialogActions>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loadingText="Booking...">
          Create Pickup
        </Button>
      </DialogActions>
    </Form>
  );
};
