import { AddressField } from '@vritti/quantum-ui/AddressField';
import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { useOrgCountryCode } from '@vritti/quantum-ui/hooks';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import {
  ADDRESS_FUNCTION_OPTIONS,
  type AddAddressFormData,
  type AddAddressFormValues,
  addAddressSchema,
} from '@/schemas/party-addresses';
import type { AddressesBinding } from '../../../bindings';
import { FunctionsEditor } from '../../../forms/FunctionsEditor';

interface AddAddressDialogProps {
  partyId: string;
  binding: AddressesBinding;
  onSuccess: () => void;
  onCancel: () => void;
}

export const AddAddressDialog: React.FC<AddAddressDialogProps> = ({ partyId, binding, onSuccess, onCancel }) => {
  const orgCountryCode = useOrgCountryCode();
  const form = useForm<AddAddressFormValues, unknown, AddAddressFormData>({
    resolver: zodResolver(addAddressSchema),
    defaultValues: { address: { countryCode: orgCountryCode }, functions: [] },
  });

  const createMutation = binding.useCreate(partyId, { onSuccess });

  return (
    <Form form={form} mutation={createMutation} resetOnSuccess onCancel={onCancel}>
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
        <Button type="submit" loadingText="Adding...">
          Add Address
        </Button>
      </DialogActions>
    </Form>
  );
};
