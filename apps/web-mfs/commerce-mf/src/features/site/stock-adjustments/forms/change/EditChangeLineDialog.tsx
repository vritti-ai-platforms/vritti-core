import { Button } from '@vritti/quantum-ui/Button';
import { useContextState } from '@vritti/quantum-ui/ContextBar';
import { Dialog, DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { zodResolver } from '@vritti/quantum-ui/zod';
import { ClipboardMinus } from 'lucide-react';
import { useMemo } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useBatchUnit } from '@/components/inventory-items/useBatchUnit';
import { useUpdateChangeStockAdjustmentLine } from '@/hooks/site/stock-adjustments';
import { asksForPieces } from '@/schemas/batch-size';
import {
  buildUpdateChangeLineSchema,
  type ChangeQuantityRules,
  changeQuantityPayload,
  type InventoryTracking,
  type StockAdjustmentLineData,
  type StockAdjustmentType,
  StockAdjustmentTypeValues,
  type UpdateChangeLineFormData,
} from '@/schemas/stock-adjustments';
import type { ItemUomOption } from '@/selectors/uom';
import { changeQuantityFields } from './changeQuantityFields';

// Edit allows changing quantity + UOM; quant binding cannot change after creation.
export const EditChangeLineForm = ({
  adjustmentId,
  inventoryItemId,
  line,
  tracking,
  adjustmentType,
  onSuccess,
  onCancel,
}: {
  adjustmentId: string;
  inventoryItemId: string;
  line: StockAdjustmentLineData;
  tracking: InventoryTracking;
  adjustmentType: StockAdjustmentType;
  onSuccess: () => void;
  onCancel: () => void;
}) => {
  const isItem = tracking === 'SERIAL' || tracking === 'LOT_SERIAL';
  const isCorrection = adjustmentType === StockAdjustmentTypeValues.CORRECTION;
  // The picked unit, whose decimals the quantity keeps to
  const unitPicker = useContextState<ItemUomOption>({});
  const uomId = unitPicker.selectedOption?.value;
  const decimals = unitPicker.selectedOption?.additionals.decimals;
  const batchUnit = useBatchUnit(inventoryItemId);
  const byPieces = line.packQty !== null && asksForPieces(batchUnit, uomId);

  const rules = useMemo<ChangeQuantityRules>(
    () => ({ isCorrection, decimals, maxPieces: line.quantPackQty ?? undefined, byPieces }),
    [isCorrection, decimals, line.quantPackQty, byPieces],
  );
  const resolver = useMemo(() => zodResolver(buildUpdateChangeLineSchema(rules)), [rules]);

  const form = useForm<UpdateChangeLineFormData>({
    resolver,
    defaultValues: { uomQty: line.uomQty, pieces: line.packQty ?? undefined, uomId: line.uomId },
  });
  const pieces = useWatch({ control: form.control, name: 'pieces' });

  const mutation = useUpdateChangeStockAdjustmentLine(adjustmentId, line.id, { onSuccess });

  return (
    <Form
      form={form}
      mutation={mutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ ...changeQuantityPayload(data, byPieces), uomId: data.uomId })}
    >
      <p className="text-sm">
        <span className="text-muted-foreground">Quant:</span> {line.quantLotNumber ? `${line.quantLotNumber} @ ` : ''}
        {line.quantLocationName ?? '—'}
      </p>
      {!isItem ? (
        changeQuantityFields({ inventoryItemId, rules, pieces, unitPicker, unitLocked: false })
      ) : (
        <p className="text-xs text-muted-foreground">
          Quantity is derived from the number of serials picked ({line.lineItemsCount}).
        </p>
      )}

      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        {!isItem && (
          <Button type="submit" loadingText="Saving...">
            Save
          </Button>
        )}
      </DialogActions>
    </Form>
  );
};

export const EditChangeLineDialog = ({
  adjustmentId,
  inventoryItemId,
  line,
  tracking,
  adjustmentType,
  handle,
}: {
  adjustmentId: string;
  inventoryItemId: string;
  line: StockAdjustmentLineData | null;
  tracking: InventoryTracking;
  adjustmentType: StockAdjustmentType;
  handle: ReturnType<typeof useDialog>;
}) => (
  <Dialog
    handle={handle}
    icon={ClipboardMinus}
    title="Edit Line"
    description="Update the quantity for this line."
    content={(close) =>
      line ? (
        <EditChangeLineForm
          adjustmentId={adjustmentId}
          inventoryItemId={inventoryItemId}
          line={line}
          tracking={tracking}
          adjustmentType={adjustmentType}
          onSuccess={close}
          onCancel={close}
        />
      ) : null
    }
  />
);
