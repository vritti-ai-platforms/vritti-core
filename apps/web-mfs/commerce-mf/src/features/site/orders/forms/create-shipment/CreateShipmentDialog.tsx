import { AddressField } from '@vritti/quantum-ui/AddressField';
import { Button } from '@vritti/quantum-ui/Button';
import { DateTimePicker } from '@vritti/quantum-ui/DateTimePicker';
import { DetailField } from '@vritti/quantum-ui/DetailField';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { useFormatters, useOrgCountryCode, useWorkspaceTimeZone } from '@vritti/quantum-ui/hooks';
import { PhoneField } from '@vritti/quantum-ui/PhoneField';
import { Select } from '@vritti/quantum-ui/Select';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useEffect } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useCreateOrderShipment } from '@/hooks/site/orders';
import {
  buildCreateShipmentSchema,
  type CreateShipmentFormData,
  type CreateShipmentFormValues,
  needsDeliveryAddress,
  needsPickupRequest,
  type OrderCourierEstimate,
  type OrderCourierOption,
  type OrderDetail,
  offersPickupAndReturnTypes,
  SHIPMENT_PICKUP_TYPE_OPTIONS,
  SHIPMENT_RETURN_TYPE_OPTIONS,
  type ShipmentAddress,
  ShipmentPickupTypeValues,
  ShipmentReturnTypeValues,
  toCreateShipmentPayload,
} from '@/schemas/orders';
import { courierMoney, courierName } from '../../components/CourierEstimate';
import { OrderAmount } from '../../components/OrderAmount';
import { kgText } from '../../components/order-packing';

interface CreateShipmentDialogProps {
  order: OrderDetail;
  courier: OrderCourierOption;
  estimate: OrderCourierEstimate;
  pickupAddress: ShipmentAddress;
  onSuccess: () => void;
  onCancel: () => void;
}

// Confirms the order's pickup with a courier, asking only for the pickup time or address parts the packages cannot supply
export const CreateShipmentDialog: React.FC<CreateShipmentDialogProps> = ({
  order,
  courier,
  estimate,
  pickupAddress,
  onSuccess,
  onCancel,
}) => {
  const fmt = useFormatters();
  const askPickup = needsPickupRequest(courier.providerCode);
  const askAddress = needsDeliveryAddress(order);
  const askTypes = offersPickupAndReturnTypes(courier.providerCode);
  const provider = courierName(courier.providerCode);
  const timeZone = useWorkspaceTimeZone();
  const orgCountryCode = useOrgCountryCode();
  const form = useForm<CreateShipmentFormValues, unknown, CreateShipmentFormData>({
    resolver: zodResolver(buildCreateShipmentSchema(askAddress)),
    defaultValues: {
      askPickup,
      pickupAt: null,
      pickupEmail: '',
      askTypes,
      pickupType: ShipmentPickupTypeValues.SELLER,
      returnType: ShipmentReturnTypeValues.SELLER,
      deliveryAddress: askAddress
        ? {
            phone: order.customerPhone ?? '',
            address: order.shipmentAddress ?? { countryCode: orgCountryCode },
          }
        : undefined,
    },
  });
  const createMutation = useCreateOrderShipment({ onSuccess });
  const isCod = order.paymentStatus === 'COD';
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
      transformSubmit={(data) => ({ id: order.id, data: toCreateShipmentPayload(courier.accountId, data, timeZone) })}
    >
      <div className="grid grid-cols-2 gap-4">
        <DetailField
          label="Packages"
          type="string"
          value={`${fmt.number(estimate.packageCount).primary}, ${
            estimate.bookingKind === 'MULTI_PACKAGE' ? 'multi-package shipment' : 'single package'
          }`}
        />
        <DetailField label="Charged Weight" type="string" value={kgText(fmt, estimate.chargedWeightGrams)} />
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
        <DetailField
          label="Estimate"
          type="currency"
          value={courierMoney(estimate.status === 'ESTIMATED' ? estimate.amount : null, estimate.currencyCode)}
        />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <DetailField label={`Pickup from ${pickupAddress.name}`} type="address" value={pickupAddress.address} />
        <DetailField
          label={order.customerName ? `Deliver to ${order.customerName}` : 'Deliver to'}
          type="address"
          value={order.shipmentAddress}
        />
      </div>
      {askTypes && (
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
      )}
      {askPickup && (
        <div className="grid grid-cols-2 gap-3">
          <p className="col-span-2 text-muted-foreground text-sm">
            {provider} collects only when asked. Say when it should come.
          </p>
          <div className="col-span-2">
            <DateTimePicker name="pickupAt" label="Pickup date and time" minDate={new Date()} />
          </div>
          <div className="col-span-2">
            <TextField
              name="pickupEmail"
              label="Pickup contact email"
              type="email"
              placeholder="Optional"
              description={`Needed the first time this site ships with ${provider}, to register it as a pickup place.`}
            />
          </div>
        </div>
      )}
      {askAddress && (
        <div className="flex flex-col gap-3">
          <p className="text-muted-foreground text-sm">
            {provider} needs a phone and the city, region and postal code of the address. Fill in what's missing to
            book.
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
