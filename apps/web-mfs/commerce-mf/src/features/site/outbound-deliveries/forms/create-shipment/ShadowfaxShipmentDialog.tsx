import { AddressField } from '@vritti/quantum-ui/AddressField';
import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { useOrgCountryCode } from '@vritti/quantum-ui/hooks';
import { PhoneField } from '@vritti/quantum-ui/PhoneField';
import { Select } from '@vritti/quantum-ui/Select';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useEffect } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useCreateOutboundDeliveryShipment } from '@/hooks/site/outbound-deliveries';
import {
  buildShadowfaxShipmentSchema,
  needsDeliveryAddress,
  type OutboundDeliveryCourierEstimate,
  type OutboundDeliveryCourierOption,
  type OutboundDeliveryDetail,
  SHIPMENT_PICKUP_TYPE_OPTIONS,
  SHIPMENT_RETURN_TYPE_OPTIONS,
  type ShadowfaxShipmentFormData,
  type ShadowfaxShipmentFormValues,
  type ShipmentAddress,
  ShipmentPickupTypeValues,
  ShipmentProviderValues,
  ShipmentReturnTypeValues,
  toShadowfaxShipmentPayload,
} from '@/schemas/outbound-deliveries';
import { ShipmentBookingSummary } from '../../components/create-shipment/ShipmentBookingSummary';

interface ShadowfaxShipmentDialogProps {
  delivery: OutboundDeliveryDetail;
  courier: OutboundDeliveryCourierOption;
  estimate: OutboundDeliveryCourierEstimate;
  pickupAddress: ShipmentAddress;
  onSuccess: () => void;
  onCancel: () => void;
}

// Books the delivery's pickup with Shadowfax, asking who hands the parcel over and where an undelivered one goes back
export const ShadowfaxShipmentDialog: React.FC<ShadowfaxShipmentDialogProps> = ({
  delivery,
  courier,
  estimate,
  pickupAddress,
  onSuccess,
  onCancel,
}) => {
  const askAddress = needsDeliveryAddress(delivery);
  const orgCountryCode = useOrgCountryCode();
  const form = useForm<ShadowfaxShipmentFormValues, unknown, ShadowfaxShipmentFormData>({
    resolver: zodResolver(buildShadowfaxShipmentSchema(askAddress)),
    defaultValues: {
      pickupType: ShipmentPickupTypeValues.SELLER,
      returnType: ShipmentReturnTypeValues.SELLER,
      deliveryAddress: askAddress
        ? { phone: delivery.shipToPhone ?? '', address: delivery.shipToAddress ?? { countryCode: orgCountryCode } }
        : undefined,
    },
  });
  const createMutation = useCreateOutboundDeliveryShipment({ onSuccess });
  const fromWarehouse = useWatch({ control: form.control, name: 'pickupType' }) === ShipmentPickupTypeValues.WAREHOUSE;

  // Moves the return to the origin once the pickup is a warehouse, the only return such a pickup takes
  useEffect(() => {
    if (fromWarehouse) form.setValue('returnType', ShipmentReturnTypeValues.ORIGIN);
  }, [fromWarehouse, form]);

  return (
    <Form
      form={form}
      mutation={createMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({
        id: delivery.id,
        provider: ShipmentProviderValues.SHADOWFAX,
        data: toShadowfaxShipmentPayload(courier.accountId, data),
      })}
    >
      <ShipmentBookingSummary delivery={delivery} estimate={estimate} pickupAddress={pickupAddress} />
      <div className="grid grid-cols-2 gap-3">
        <Select
          name="pickupType"
          label="Pickup type"
          placeholder="Select pickup type"
          options={SHIPMENT_PICKUP_TYPE_OPTIONS}
        />
        <Select
          name="returnType"
          label="Return type"
          placeholder="Select return type"
          options={
            fromWarehouse
              ? SHIPMENT_RETURN_TYPE_OPTIONS.filter((option) => option.value === ShipmentReturnTypeValues.ORIGIN)
              : SHIPMENT_RETURN_TYPE_OPTIONS
          }
          description={fromWarehouse ? 'A warehouse pickup always returns to the origin.' : undefined}
        />
      </div>
      {askAddress && (
        <div className="flex flex-col gap-3">
          <p className="text-muted-foreground text-sm">
            Shadowfax needs a phone and the city, region and postal code of the address. Fill in what's missing to book.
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
