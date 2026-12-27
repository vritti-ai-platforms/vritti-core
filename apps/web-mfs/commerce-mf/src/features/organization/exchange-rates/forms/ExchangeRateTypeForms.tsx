import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { Switch } from '@vritti/quantum-ui/Switch';
import { CurrencySelector } from '@vritti/quantum-ui/selects/currency';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useCreateExchangeRateType, useUpdateExchangeRateType } from '@/hooks/organization/exchange-rates';
import {
  type CreateExchangeRateTypeFormData,
  createExchangeRateTypeSchema,
  type ExchangeRateType,
  type UpdateExchangeRateTypeFormData,
  updateExchangeRateTypeSchema,
} from '@/schemas/exchange-rates';

// How a rate type's rates are read: both ways or only as entered, and through a reference currency or pair by pair; a
// plain fragment rather than a component so <Form> wires each field by name
function readingFields() {
  return (
    <>
      <Switch
        name="twoWay"
        label="Two-Way"
        description="One rate for a pair of currencies is used in both directions; off, each direction is entered and may differ"
      />
      <CurrencySelector
        name="referenceCurrencyCode"
        label="Reference Currency"
        placeholder="None"
        clearable
        description="Every rate is entered against it, and any other pair is worked out through it"
      />
    </>
  );
}

interface AddExchangeRateTypeFormProps {
  onSuccess: () => void;
  onCancel: () => void;
}

// Adds a kind of rate the organization keeps
export const AddExchangeRateTypeForm: React.FC<AddExchangeRateTypeFormProps> = ({ onSuccess, onCancel }) => {
  const form = useForm<CreateExchangeRateTypeFormData>({
    resolver: zodResolver(createExchangeRateTypeSchema),
    defaultValues: { code: '', name: '', twoWay: true },
  });
  const addMutation = useCreateExchangeRateType({ onSuccess });

  return (
    <Form
      form={form}
      mutation={addMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={(data) => ({
        code: data.code,
        name: data.name,
        twoWay: data.twoWay,
        referenceCurrencyCode: data.referenceCurrencyCode === undefined ? null : data.referenceCurrencyCode,
      })}
    >
      <TextField name="name" label="Name" placeholder="e.g. Standard" />
      <TextField name="code" label="Code" placeholder="e.g. standard" />
      {readingFields()}
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Adding...">
          Add Rate Type
        </Button>
      </DialogActions>
    </Form>
  );
};

interface EditExchangeRateTypeFormProps {
  rateType: ExchangeRateType;
  onSuccess: () => void;
  onCancel: () => void;
}

// Renames a rate type and changes how its rates are read
export const EditExchangeRateTypeForm: React.FC<EditExchangeRateTypeFormProps> = ({
  rateType,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<UpdateExchangeRateTypeFormData>({
    resolver: zodResolver(updateExchangeRateTypeSchema),
    defaultValues: {
      name: rateType.name,
      twoWay: rateType.twoWay,
      ...(rateType.referenceCurrencyCode ? { referenceCurrencyCode: rateType.referenceCurrencyCode } : {}),
    },
  });
  const updateMutation = useUpdateExchangeRateType({ onSuccess });

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({
        id: rateType.id,
        data: {
          name: data.name,
          twoWay: data.twoWay,
          referenceCurrencyCode: data.referenceCurrencyCode === undefined ? null : data.referenceCurrencyCode,
        },
      })}
    >
      <TextField name="name" label="Name" placeholder="e.g. Standard" />
      {readingFields()}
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
