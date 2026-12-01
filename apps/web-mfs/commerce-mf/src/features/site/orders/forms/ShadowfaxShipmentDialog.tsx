import { Button } from '@vritti/quantum-ui/Button';
import { DetailField } from '@vritti/quantum-ui/DetailField';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useCreateOrderShipment } from '@/hooks/site/orders';
import {
  formatOrderAddress,
  type OrderCourierOption,
  type OrderDetail,
  type ShadowfaxShipmentFormData,
  type ShipmentAddress,
  shadowfaxShipmentSchema,
  toShadowfaxShipmentPayload,
} from '@/schemas/orders';
import { useWeightEstimate, WeightEstimateResult } from '../components/CourierEstimate';
import { OrderAmount } from '../components/OrderAmount';

interface ShadowfaxShipmentDialogProps {
  order: OrderDetail;
  courier: OrderCourierOption;
  pickupAddress: ShipmentAddress;
  // The weight the courier's card was priced at, in grams
  initialGrams: number | undefined;
  onSuccess: () => void;
  onCancel: () => void;
}

// True when the order's address lacks a part Shadowfax needs, so the form asks for it
function needsAddress(order: OrderDetail): boolean {
  const address = order.shipmentAddress;
  return !address?.line1 || !address.city || !address.state || !address.pincode || !order.customerPhone;
}

// Raises the order's shipment with Shadowfax: the parcel's weight, where it is collected and where it goes
export const ShadowfaxShipmentDialog: React.FC<ShadowfaxShipmentDialogProps> = ({
  order,
  courier,
  pickupAddress,
  initialGrams,
  onSuccess,
  onCancel,
}) => {
  const askAddress = needsAddress(order);
  const form = useForm<ShadowfaxShipmentFormData>({
    resolver: zodResolver(shadowfaxShipmentSchema),
    defaultValues: {
      weightKg: initialGrams ? Number((initialGrams / 1000).toFixed(2)) : undefined,
      askAddress,
      deliveryAddress: {
        line1: order.shipmentAddress?.line1 ?? '',
        city: order.shipmentAddress?.city ?? '',
        state: order.shipmentAddress?.state ?? '',
        pincode: order.shipmentAddress?.pincode ?? '',
        phone: order.shipmentAddress?.phone ?? order.customerPhone ?? '',
      },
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
      transformSubmit={(data) => ({ id: order.id, data: toShadowfaxShipmentPayload(courier.accountId, data) })}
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
      {askAddress && (
        <div className="grid grid-cols-2 gap-3">
          <p className="col-span-2 text-muted-foreground text-sm">
            The order's address is missing parts Shadowfax needs. Fill them in to book.
          </p>
          <div className="col-span-2">
            <TextField name="deliveryAddress.line1" label="Address" placeholder="House, building and street" />
          </div>
          <TextField name="deliveryAddress.city" label="City" />
          <TextField name="deliveryAddress.state" label="State" />
          <TextField name="deliveryAddress.pincode" label="Pincode" inputMode="numeric" maxLength={6} />
          <TextField name="deliveryAddress.phone" label="Phone" inputMode="tel" />
        </div>
      )}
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
