import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { RadioGroup } from '@vritti/quantum-ui/RadioGroup';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useCreateValuationRun } from '@/hooks/legal-entity/stock-valuation';
import {
  type CreateValuationRunFormData,
  createValuationRunSchema,
  type ValuationRunMethod,
  valuationRunMethodOptions,
} from '@/schemas/stock-valuation';
import { SiteSelector } from '@/selectors/site';

interface ValueStockDialogProps {
  // The method the company reports on, picked to begin with
  method: ValuationRunMethod;
  onSuccess: () => void;
  onCancel: () => void;
}

// Values the stock one of the company's sites holds now by another method than its books use
export const ValueStockDialog: React.FC<ValueStockDialogProps> = ({ method, onSuccess, onCancel }) => {
  const form = useForm<CreateValuationRunFormData>({
    resolver: zodResolver(createValuationRunSchema),
    defaultValues: { method },
  });
  const createMutation = useCreateValuationRun({ onSuccess });

  return (
    <Form form={form} mutation={createMutation} resetOnSuccess onCancel={onCancel}>
      <div className="space-y-4">
        <SiteSelector name="siteId" label="Site" />
        <RadioGroup name="method" label="Method" variant="card" options={valuationRunMethodOptions} />
      </div>
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Valuing...">
          Value Stock
        </Button>
      </DialogActions>
    </Form>
  );
};
