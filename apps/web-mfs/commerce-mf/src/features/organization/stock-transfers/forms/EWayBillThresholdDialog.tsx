import { Button } from '@vritti/quantum-ui/Button';
import { CurrencyField } from '@vritti/quantum-ui/CurrencyField';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { useOrgCountryCode, useWorkspaceCurrency } from '@vritti/quantum-ui/hooks';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useCreateEWayBillThreshold, useUpdateEWayBillThreshold } from '@/hooks/organization/e-way-bill-thresholds';
import {
  type CreateEWayBillThresholdFormData,
  type CreateEWayBillThresholdFormValues,
  createEWayBillThresholdSchema,
  type EWayBillThresholdRow,
  type UpdateEWayBillThresholdFormData,
  type UpdateEWayBillThresholdFormValues,
  updateEWayBillThresholdSchema,
} from '@/schemas/e-way-bill-thresholds';
import { JurisdictionSelector } from '@/selectors/jurisdiction';

interface DialogProps {
  onSuccess: () => void;
  onCancel: () => void;
}

// Sets a state's own e-way bill threshold in place of the default
export const AddEWayBillThresholdDialog: React.FC<DialogProps> = ({ onSuccess, onCancel }) => {
  const country = useOrgCountryCode();
  const workspaceCurrency = useWorkspaceCurrency();
  const form = useForm<CreateEWayBillThresholdFormValues, unknown, CreateEWayBillThresholdFormData>({
    resolver: zodResolver(createEWayBillThresholdSchema),
  });
  const createMutation = useCreateEWayBillThreshold({ onSuccess });

  return (
    <Form form={form} mutation={createMutation} resetOnSuccess onCancel={onCancel}>
      <JurisdictionSelector name="jurisdictionId" label="State" placeholder="Select state" country={country} />
      <CurrencyField
        name="threshold"
        label="Threshold"
        description="An e-way bill is needed when a consignment from this state is worth more"
        defaultCurrencyCode={workspaceCurrency}
      />
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Adding...">
          Add Threshold
        </Button>
      </DialogActions>
    </Form>
  );
};

// Changes a state's e-way bill threshold
export const EditEWayBillThresholdDialog: React.FC<DialogProps & { row: EWayBillThresholdRow }> = ({
  row,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<UpdateEWayBillThresholdFormValues, unknown, UpdateEWayBillThresholdFormData>({
    resolver: zodResolver(updateEWayBillThresholdSchema),
    defaultValues: { threshold: row.threshold },
  });
  const updateMutation = useUpdateEWayBillThreshold({ onSuccess });

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ id: row.id, threshold: data.threshold })}
    >
      <CurrencyField name="threshold" label="Threshold" currencyCode={row.threshold.currency} />
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          Save Threshold
        </Button>
      </DialogActions>
    </Form>
  );
};
