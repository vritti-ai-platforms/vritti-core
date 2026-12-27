import { Button } from '@vritti/quantum-ui/Button';
import { CurrencyField } from '@vritti/quantum-ui/CurrencyField';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { useWorkspaceCurrency } from '@vritti/quantum-ui/hooks';
import { Select } from '@vritti/quantum-ui/Select';
import { Switch } from '@vritti/quantum-ui/Switch';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useSetItemValuation } from '@/hooks/site/inventory-items';
import type { InventoryTracking } from '@/schemas/inventory-items';
import {
  type ItemValuationData,
  priceControlOptions,
  type SetItemValuationFormData,
  type SetItemValuationFormInput,
  setItemValuationSchema,
  valuedPerBatchBlock,
} from '@/schemas/item-valuation';

interface ItemValuationDialogProps {
  valuation: ItemValuationData;
  uomSymbol: string;
  tracking: InventoryTracking;
  onSuccess: () => void;
  onCancel: () => void;
}

export const ItemValuationDialog: React.FC<ItemValuationDialogProps> = ({
  valuation,
  uomSymbol,
  tracking,
  onSuccess,
  onCancel,
}) => {
  const workspaceCurrency = useWorkspaceCurrency();
  const form = useForm<SetItemValuationFormInput, unknown, SetItemValuationFormData>({
    resolver: zodResolver(setItemValuationSchema),
    defaultValues: {
      priceControl: valuation.priceControl,
      valuedPerBatch: valuation.valuedPerBatch,
      ...(valuation.valuationPrice ? { valuationPrice: valuation.valuationPrice } : {}),
    },
  });
  const priceControl = useWatch({ control: form.control, name: 'priceControl' });
  const perBatchBlock = valuedPerBatchBlock(tracking, priceControl);
  const setMutation = useSetItemValuation({ onSuccess });

  return (
    <Form
      form={form}
      mutation={setMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ inventoryItemId: valuation.inventoryItemId, data })}
    >
      <div className="space-y-4">
        <Select name="priceControl" label="Price Control" options={priceControlOptions} clearable={false} />
        <CurrencyField name="valuationPrice" label={`Price Per ${uomSymbol}`} currencyCode={workspaceCurrency} />
        <Switch
          name="valuedPerBatch"
          label="Valued Per Batch"
          description="Stock leaves at the cost of the batch it is taken from"
          disabled={perBatchBlock !== undefined}
          disabledTip={perBatchBlock}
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
