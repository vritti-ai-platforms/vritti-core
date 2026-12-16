import { AddressField } from '@vritti/quantum-ui/AddressField';
import { Button } from '@vritti/quantum-ui/Button';
import { DateTimePicker } from '@vritti/quantum-ui/DateTimePicker';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { useOrgCountryCode, useWorkspaceTimeZone } from '@vritti/quantum-ui/hooks';
import { PhoneField } from '@vritti/quantum-ui/PhoneField';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useCreateOrderShipment } from '@/hooks/site/orders';
import {
  buildDelhiveryShipmentSchema,
  type DelhiveryShipmentFormData,
  type DelhiveryShipmentFormValues,
  needsDeliveryAddress,
  type OrderCourierEstimate,
  type OrderCourierOption,
  type OrderDetail,
  type ShipmentAddress,
  ShipmentProviderValues,
  toDelhiveryShipmentPayload,
} from '@/schemas/orders';
import { ShipmentBookingSummary } from '../../components/create-shipment/ShipmentBookingSummary';

interface DelhiveryShipmentDialogProps {
  order: OrderDetail;
  courier: OrderCourierOption;
  estimate: OrderCourierEstimate;
  pickupAddress: ShipmentAddress;
  onSuccess: () => void;
  onCancel: () => void;
}

// Books the order's pickup with Delhivery, asking when it should collect and, for a new site, a contact email
export const DelhiveryShipmentDialog: React.FC<DelhiveryShipmentDialogProps> = ({
  order,
  courier,
  estimate,
  pickupAddress,
  onSuccess,
  onCancel,
}) => {
  const askAddress = needsDeliveryAddress(order);
  const timeZone = useWorkspaceTimeZone();
  const orgCountryCode = useOrgCountryCode();
  const form = useForm<DelhiveryShipmentFormValues, unknown, DelhiveryShipmentFormData>({
    resolver: zodResolver(buildDelhiveryShipmentSchema(askAddress)),
    defaultValues: {
      pickupAt: null,
      pickupEmail: '',
      deliveryAddress: askAddress
        ? { phone: order.customerPhone ?? '', address: order.shipmentAddress ?? { countryCode: orgCountryCode } }
        : undefined,
    },
  });
  const createMutation = useCreateOrderShipment({ onSuccess });

  return (
    <Form
      form={form}
      mutation={createMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({
        id: order.id,
        provider: ShipmentProviderValues.DELHIVERY,
        data: toDelhiveryShipmentPayload(courier.accountId, data, timeZone),
      })}
    >
      <ShipmentBookingSummary order={order} estimate={estimate} pickupAddress={pickupAddress} />
      <div className="flex flex-col gap-3">
        <p className="text-muted-foreground text-sm">Delhivery collects only when asked. Say when it should come.</p>
        <DateTimePicker name="pickupAt" label="Pickup date and time" minDate={new Date()} />
        <TextField
          name="pickupEmail"
          label="Pickup contact email"
          type="email"
          placeholder="Optional"
          description="Needed the first time this site ships with Delhivery, to register it as a pickup place."
        />
      </div>
      {askAddress && (
        <div className="flex flex-col gap-3">
          <p className="text-muted-foreground text-sm">
            Delhivery needs a phone and the city, region and postal code of the address. Fill in what's missing to book.
          </p>
          <PhoneField name="deliveryAddress.phone" label="Phone" placeholder="e.g. +91 98765 43210" />
          <AddressField name="deliveryAddress.address" label="Deliver to" />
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
