import { AddressField } from '@vritti/quantum-ui/AddressField';
import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import {
  ADDRESS_FUNCTION_OPTIONS,
  type AddAddressFormData,
  type AddAddressFormValues,
  addAddressSchema,
  type PartyAddressRow,
} from '@/schemas/party-addresses';
import type { AddressesBinding } from '../../../bindings';
import { FunctionsEditor } from '../../../forms/FunctionsEditor';

interface EditAddressDialogProps {
  partyId: string;
  binding: AddressesBinding;
  address: PartyAddressRow;
  onSuccess: () => void;
  onCancel: () => void;
}

export const EditAddressDialog: React.FC<EditAddressDialogProps> = ({
  partyId,
  binding,
  address,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<AddAddressFormValues, unknown, AddAddressFormData>({
    resolver: zodResolver(addAddressSchema),
    defaultValues: {
      address: address.address,
      functions: address.functions.map((item) => ({ function: item.function, isPrimary: item.isPrimary })),
    },
  });

  const updateMutation = binding.useUpdate(partyId, { onSuccess });

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data: AddAddressFormData) => ({ addressId: address.id, data })}
    >
      <div className="flex flex-col gap-6">
        <FormSection title="Address" contentClassName="block">
          <AddressField name="address" />
        </FormSection>
        <FormSection title="Handles" contentClassName="block">
          <FunctionsEditor name="functions" label="Address Functions" options={ADDRESS_FUNCTION_OPTIONS} />
        </FormSection>
      </div>
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          Save Changes
        </Button>
      </DialogActions>
    </Form>
  );
};
