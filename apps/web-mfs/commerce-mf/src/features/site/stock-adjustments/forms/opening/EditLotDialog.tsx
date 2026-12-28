import { Button } from '@vritti/quantum-ui/Button';
import { DatePicker } from '@vritti/quantum-ui/Date';
import { Dialog, DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import { ClipboardMinus } from 'lucide-react';
import { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { batchSizeFields } from '@/components/inventory-items/batchSizeFields';
import { useBatchUnit } from '@/components/inventory-items/useBatchUnit';
import { useUpdateStockAdjustmentLot } from '@/hooks/site/stock-adjustments';
import {
  type AddStockAdjustmentLotFormData,
  buildStockAdjustmentLotSchema,
  type StockAdjustmentLotData,
} from '@/schemas/stock-adjustments';

const toDateInput = (value: string | null): string => (value ? value.slice(0, 10) : '');

const EditLotForm = ({
  adjustmentId,
  inventoryItemId,
  lot,
  onSuccess,
  onCancel,
}: {
  adjustmentId: string;
  inventoryItemId: string;
  lot: StockAdjustmentLotData;
  onSuccess: () => void;
  onCancel: () => void;
}) => {
  const batchUnit = useBatchUnit(inventoryItemId);
  const schema = useMemo(() => buildStockAdjustmentLotSchema(batchUnit), [batchUnit]);
  const form = useForm<AddStockAdjustmentLotFormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      lotNumber: lot.lotNumber,
      manufacturingDate: toDateInput(lot.manufacturingDate),
      expiryDate: toDateInput(lot.expiryDate),
      size: lot.size ? { uomQty: lot.size.uomQty, primaryUomQty: lot.size.primaryUomQty } : undefined,
    },
  });

  const manufacturingDate = form.watch('manufacturingDate');
  const expiryDate = form.watch('expiryDate');
  const expiryMinDate = manufacturingDate ? new Date(manufacturingDate) : undefined;
  const mfgMaxDate = expiryDate ? new Date(expiryDate) : undefined;

  const mutation = useUpdateStockAdjustmentLot(adjustmentId, lot.id, { onSuccess });

  return (
    <Form
      form={form}
      mutation={mutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({
        lotNumber: data.lotNumber,
        manufacturingDate: data.manufacturingDate,
        expiryDate: data.expiryDate,
        size: batchUnit ? data.size : undefined,
      })}
    >
      <TextField name="lotNumber" label="Lot Number" placeholder="e.g. ABC-2024-001" />
      <DatePicker name="manufacturingDate" label="Manufacturing Date" maxDate={mfgMaxDate} />
      <DatePicker name="expiryDate" label="Expiry Date" minDate={expiryMinDate} />
      {batchSizeFields(batchUnit)}

      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" disabled={batchUnit === undefined} loadingText="Saving...">
          Save
        </Button>
      </DialogActions>
    </Form>
  );
};

export const EditLotDialog = ({
  adjustmentId,
  inventoryItemId,
  lot,
  handle,
}: {
  adjustmentId: string;
  inventoryItemId: string;
  lot: StockAdjustmentLotData | null;
  handle: ReturnType<typeof useDialog>;
}) => (
  <Dialog
    handle={handle}
    icon={ClipboardMinus}
    title="Edit Lot"
    description="Update this lot's number or dates."
    content={(close) =>
      lot ? (
        <EditLotForm
          adjustmentId={adjustmentId}
          inventoryItemId={inventoryItemId}
          lot={lot}
          onSuccess={close}
          onCancel={close}
        />
      ) : null
    }
  />
);
