import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { Switch } from '@vritti/quantum-ui/Switch';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useMemo } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import {
  type AddIdentifierFormData,
  buildAddIdentifierSchema,
  identifierTypeFormat,
} from '@/schemas/party-identifiers';
import { IdentifierTypeSelector } from '@/selectors/identifier-type';
import type { IdentifiersBinding } from '../../../bindings';

interface AddIdentifierDialogProps {
  partyId: string;
  countryCode: string;
  binding: IdentifiersBinding;
  onSuccess: () => void;
  onCancel: () => void;
}

export const AddIdentifierDialog: React.FC<AddIdentifierDialogProps> = ({
  partyId,
  countryCode,
  binding,
  onSuccess,
  onCancel,
}) => {
  const schema = useMemo(() => buildAddIdentifierSchema(countryCode, binding.holder), [countryCode, binding.holder]);
  const form = useForm<AddIdentifierFormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      idValue: '',
      isPrimary: false,
    },
  });

  const createMutation = binding.useCreate(partyId, { onSuccess });
  const idType = useWatch({ control: form.control, name: 'idType' });
  const format = idType ? identifierTypeFormat(countryCode, binding.holder, idType) : undefined;

  return (
    <Form form={form} mutation={createMutation} resetOnSuccess onCancel={onCancel}>
      <div className="flex flex-col gap-6">
        <FormSection title="Identity document">
          <IdentifierTypeSelector name="idType" countryCode={countryCode} holder={binding.holder} />
          <TextField
            name="idValue"
            label="Number"
            placeholder={format ? `e.g. ${format.example}` : 'As printed on the document'}
          />
        </FormSection>
        <FormSection title="Status" contentClassName="grid grid-cols-1 gap-4">
          <Switch name="isPrimary" label="Primary identifier" description="Used as the default for this type" />
        </FormSection>
      </div>
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Adding...">
          Add Identifier
        </Button>
      </DialogActions>
    </Form>
  );
};
