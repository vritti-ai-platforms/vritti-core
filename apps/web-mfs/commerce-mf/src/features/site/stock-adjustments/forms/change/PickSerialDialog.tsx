import { Button } from '@vritti/quantum-ui/Button';
import { Dialog, DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { SingleSelectRow } from '@vritti/quantum-ui/Select';
import { zodResolver } from '@vritti/quantum-ui/zod';
import { ClipboardMinus } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { useAddStockAdjustmentLineItem } from '@/hooks/site/stock-adjustments';
import { type AddStockAdjustmentLineItemFormData, addStockAdjustmentLineItemSchema } from '@/schemas/stock-adjustments';
import { SerialSelector } from '@/selectors/serial';

const PickSerialForm = ({
  adjustmentId,
  lineId,
  quantId,
  lineItemsCount,
  quantity,
  onSuccess,
  onCancel,
}: {
  adjustmentId: string;
  lineId: string;
  quantId: string;
  lineItemsCount: number;
  quantity: number;
  onSuccess: () => void;
  onCancel: () => void;
}) => {
  const isLastSlot = lineItemsCount === quantity - 1;

  const form = useForm<AddStockAdjustmentLineItemFormData>({
    resolver: zodResolver(addStockAdjustmentLineItemSchema),
  });

  const mutation = useAddStockAdjustmentLineItem(adjustmentId, lineId, {
    onSuccess: () => {
      if (isLastSlot) {
        onSuccess();
      } else {
        form.reset();
      }
    },
  });

  return (
    <Form
      form={form}
      mutation={mutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ serialNumber: data.serialNumber })}
    >
      <SerialSelector
        name="serialNumber"
        label="Serial Number"
        placeholder="Pick an AVAILABLE serial"
        quantId={quantId}
        fieldKeys={{ valueKey: 'serialNumber' }}
        renderOption={({ option, selected, onSelect }) => (
          <SingleSelectRow
            name={option.label}
            description={option.description}
            selected={selected}
            onSelect={onSelect}
          />
        )}
      />
      <p className="text-xs text-muted-foreground">The serial must belong to the picked quant and be AVAILABLE.</p>
      <DialogActions>
        <Button type="button" variant="outline" onClick={onSuccess}>
          Done
        </Button>
        <Button type="submit">{isLastSlot ? 'Pick' : 'Pick & Add Another'}</Button>
      </DialogActions>
    </Form>
  );
};

export const PickSerialDialog = ({
  adjustmentId,
  lineId,
  quantId,
  lineItemsCount,
  quantity,
  handle,
}: {
  adjustmentId: string;
  lineId: string | null;
  quantId: string | null;
  lineItemsCount: number;
  quantity: number;
  handle: ReturnType<typeof useDialog>;
}) => (
  <Dialog
    handle={handle}
    icon={ClipboardMinus}
    title="Pick Serial"
    description="Select a serial to consume it from the picked quant."
    content={(close) =>
      lineId && quantId ? (
        <PickSerialForm
          adjustmentId={adjustmentId}
          lineId={lineId}
          quantId={quantId}
          lineItemsCount={lineItemsCount}
          quantity={quantity}
          onSuccess={close}
          onCancel={close}
        />
      ) : null
    }
  />
);
