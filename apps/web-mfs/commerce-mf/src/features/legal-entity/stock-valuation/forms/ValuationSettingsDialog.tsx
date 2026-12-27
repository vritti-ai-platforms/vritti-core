import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { Select } from '@vritti/quantum-ui/Select';
import { Switch } from '@vritti/quantum-ui/Switch';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useUpdateValuationSettings } from '@/hooks/legal-entity/stock-valuation';
import { priceControlOptions } from '@/schemas/item-valuation';
import {
  type ValuationSettings,
  type ValuationSettingsFormData,
  valuationSettingsSchema,
} from '@/schemas/stock-valuation';

interface ValuationSettingsDialogProps {
  settings: ValuationSettings;
  onSuccess: () => void;
  onCancel: () => void;
}

// Changes how the company values the stock its sites start to carry
export const ValuationSettingsDialog: React.FC<ValuationSettingsDialogProps> = ({ settings, onSuccess, onCancel }) => {
  const form = useForm<ValuationSettingsFormData>({
    resolver: zodResolver(valuationSettingsSchema),
    defaultValues: settings,
  });
  const updateMutation = useUpdateValuationSettings({ onSuccess });

  return (
    <Form form={form} mutation={updateMutation} onCancel={onCancel}>
      <div className="space-y-4">
        <Select
          name="defaultPriceControl"
          label="Price Control for New Items"
          options={priceControlOptions}
          clearable={false}
        />
        <Switch
          name="reportsFifo"
          label="Reports First In, First Out"
          description="The accounts value stock on hand from the latest receipts back"
        />
      </div>
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          Save
        </Button>
      </DialogActions>
    </Form>
  );
};
