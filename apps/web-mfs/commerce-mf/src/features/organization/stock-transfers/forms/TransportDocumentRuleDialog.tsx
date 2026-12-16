import { Button } from '@vritti/quantum-ui/Button';
import { CurrencyField } from '@vritti/quantum-ui/CurrencyField';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { useOrgCountryCode, useWorkspaceCurrency } from '@vritti/quantum-ui/hooks';
import { ISOCountrySelector } from '@vritti/quantum-ui/selects/iso-country';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import {
  useCreateTransportDocumentRule,
  useUpdateTransportDocumentRule,
} from '@/hooks/organization/transport-document-rules';
import {
  type CreateTransportDocumentRuleFormData,
  type CreateTransportDocumentRuleFormValues,
  createTransportDocumentRuleSchema,
  type TransportDocumentRuleRow,
  type UpdateTransportDocumentRuleFormData,
  type UpdateTransportDocumentRuleFormValues,
  updateTransportDocumentRuleSchema,
} from '@/schemas/transport-document-rules';
import { JurisdictionSelector } from '@/selectors/jurisdiction';

interface DialogProps {
  onSuccess: () => void;
  onCancel: () => void;
}

// Sets the document goods sent from a country, or one of its regions, travel with
export const AddTransportDocumentRuleDialog: React.FC<DialogProps> = ({ onSuccess, onCancel }) => {
  const orgCountryCode = useOrgCountryCode();
  const workspaceCurrency = useWorkspaceCurrency();
  const form = useForm<CreateTransportDocumentRuleFormValues, unknown, CreateTransportDocumentRuleFormData>({
    resolver: zodResolver(createTransportDocumentRuleSchema),
    defaultValues: { countryCode: orgCountryCode, documentName: '' },
  });
  const countryCode = useWatch({ control: form.control, name: 'countryCode' });
  const createMutation = useCreateTransportDocumentRule({ onSuccess });

  return (
    <Form form={form} mutation={createMutation} resetOnSuccess onCancel={onCancel}>
      <ISOCountrySelector
        name="countryCode"
        description="Where the goods are sent from"
        onChange={() => form.resetField('jurisdictionId')}
      />
      <JurisdictionSelector
        name="jurisdictionId"
        label="Region (optional)"
        placeholder="The whole country"
        description="Only for a region whose rule differs from its country's"
        country={countryCode}
        clearable
      />
      <TextField name="documentName" label="Document" placeholder="e.g. E-way bill" />
      <CurrencyField
        name="threshold"
        label="Threshold"
        description="Consignments worth this much or more need the document"
        defaultCurrencyCode={workspaceCurrency}
      />
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Adding...">
          Add Rule
        </Button>
      </DialogActions>
    </Form>
  );
};

// Changes a rule's document name and threshold
export const EditTransportDocumentRuleDialog: React.FC<DialogProps & { row: TransportDocumentRuleRow }> = ({
  row,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<UpdateTransportDocumentRuleFormValues, unknown, UpdateTransportDocumentRuleFormData>({
    resolver: zodResolver(updateTransportDocumentRuleSchema),
    defaultValues: { documentName: row.documentName, threshold: row.threshold },
  });
  const updateMutation = useUpdateTransportDocumentRule({ onSuccess });

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ id: row.id, ...data })}
    >
      <TextField name="documentName" label="Document" placeholder="e.g. E-way bill" />
      <CurrencyField name="threshold" label="Threshold" currencyCode={row.threshold.currency} />
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          Save Rule
        </Button>
      </DialogActions>
    </Form>
  );
};
