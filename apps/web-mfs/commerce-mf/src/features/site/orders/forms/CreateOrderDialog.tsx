import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { RadioGroup } from '@vritti/quantum-ui/RadioGroup';
import { TextArea } from '@vritti/quantum-ui/TextArea';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useCreateOrder } from '@/hooks/site/orders';
import {
  type CreatedOrder,
  type CreateOrderFormData,
  createOrderSchema,
  STAFF_ORDER_TYPE_OPTIONS,
  StaffOrderTypeValues,
  toCreateOrderPayload,
} from '@/schemas/orders';
import { PartyCommunicationPickerModeValues } from '@/schemas/party-communications';
import { PartyAddressSelector } from '@/selectors/party-address';
import { PartyCommunicationSelector } from '@/selectors/party-communication';
import { PersonSelector } from '@/selectors/person';

interface CreateOrderDialogProps {
  onSuccess: (order: CreatedOrder) => void;
  onCancel: () => void;
}

// Takes an order for a saved customer — by phone or message — on one of their phones and, for a delivery, to one of
// their addresses; its items are added on the order afterwards
export const CreateOrderDialog: React.FC<CreateOrderDialogProps> = ({ onSuccess, onCancel }) => {
  const form = useForm<CreateOrderFormData>({
    resolver: zodResolver(createOrderSchema),
    defaultValues: { type: StaffOrderTypeValues.DELIVERY, notes: '' },
  });
  const createMutation = useCreateOrder({ onSuccess: (response) => onSuccess(response.data) });
  const orderType = useWatch({ control: form.control, name: 'type' });
  const partyId = useWatch({ control: form.control, name: 'partyId' });

  return (
    <Form form={form} mutation={createMutation} onCancel={onCancel} transformSubmit={toCreateOrderPayload}>
      <RadioGroup name="type" label="Order Type" options={STAFF_ORDER_TYPE_OPTIONS} orientation="horizontal" />
      <PersonSelector
        name="partyId"
        label="Customer"
        placeholder="Search customers by name"
        onOptionSelect={() => {
          form.resetField('partyCommunicationId');
          form.resetField('partyAddressId');
        }}
      />
      <PartyCommunicationSelector
        key={`phone-${partyId}`}
        name="partyCommunicationId"
        mode={PartyCommunicationPickerModeValues.PLAIN}
        channel="PHONE"
        partyId={partyId}
        placeholder={partyId ? 'Select a phone' : 'Select a customer first'}
      />
      {orderType === StaffOrderTypeValues.DELIVERY && (
        <PartyAddressSelector
          key={`address-${partyId}`}
          name="partyAddressId"
          partyId={partyId}
          placeholder={partyId ? 'Select an address' : 'Select a customer first'}
        />
      )}
      <TextArea name="notes" label="Notes" placeholder="e.g. Call before delivering" />
      <DialogActions>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loadingText="Creating...">
          Create Order
        </Button>
      </DialogActions>
    </Form>
  );
};
