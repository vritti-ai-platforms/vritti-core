import { Button } from '@vritti/quantum-ui/Button';
import { useContextState } from '@vritti/quantum-ui/ContextBar';
import { Dialog, DialogActions } from '@vritti/quantum-ui/Dialog';
import Decimal from '@vritti/quantum-ui/decimal';
import { Form } from '@vritti/quantum-ui/Form';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { zodResolver } from '@vritti/quantum-ui/zod';
import { ClipboardMinus } from 'lucide-react';
import { useMemo } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useAddChangeStockAdjustmentLine } from '@/hooks/site/stock-adjustments';
import {
  type AddChangeLineFormData,
  buildAddChangeLineSchema,
  type ChangeQuantityRules,
  changeQuantityPayload,
  type InventoryTracking,
  type StockAdjustmentType,
  StockAdjustmentTypeValues,
} from '@/schemas/stock-adjustments';
import { type QuantOption, QuantSelector } from '@/selectors/quant';
import type { ItemUomOption } from '@/selectors/uom';
import { changeQuantityFields } from './changeQuantityFields';

// What stock holds in a unit, rounded down at the decimals the unit takes
function heldInUnit(
  held: QuantOption['additionals'] | undefined,
  unit: ItemUomOption['additionals'] | undefined,
): number | undefined {
  if (!held || !unit) return undefined;
  return new Decimal(held.quantity)
    .times(unit.uomQty)
    .dividedBy(unit.primaryUomQty)
    .toDecimalPlaces(unit.decimals, Decimal.ROUND_DOWN)
    .toNumber();
}

const AddChangeLineForm = ({
  adjustmentId,
  inventoryItemId,
  primaryUomId,
  tracking,
  adjustmentType,
  onSuccess,
  onCancel,
}: {
  adjustmentId: string;
  inventoryItemId: string;
  primaryUomId: string;
  tracking: InventoryTracking;
  adjustmentType: StockAdjustmentType;
  onSuccess: (lineId: string) => void;
  onCancel: () => void;
}) => {
  const isItem = tracking === 'SERIAL' || tracking === 'LOT_SERIAL';
  const isCorrection = adjustmentType === StockAdjustmentTypeValues.CORRECTION;

  // The stock picked, and the unit picked, whose decimals the quantity keeps to
  const quantPicker = useContextState<QuantOption>({});
  const held = quantPicker.selectedOption?.additionals;
  const unitPicker = useContextState<ItemUomOption>({});
  const uomId = unitPicker.selectedOption?.value;
  const unit = unitPicker.selectedOption?.additionals;

  const rules = useMemo<ChangeQuantityRules>(() => {
    const inPieces = !!held?.packUomId && uomId === held.packUomId;
    const maxPieces = held?.packQty ?? undefined;
    return {
      isCorrection,
      decimals: unit?.decimals,
      maxQty: inPieces ? maxPieces : heldInUnit(held, unit),
      maxPieces,
      byPieces: !!held?.packUomId && !!uomId && !inPieces,
    };
  }, [isCorrection, held, unit, uomId]);
  const resolver = useMemo(() => zodResolver(buildAddChangeLineSchema(rules)), [rules]);

  const form = useForm<AddChangeLineFormData>({
    resolver,
    defaultValues: { uomId: primaryUomId, uomQty: 0 },
  });
  const pieces = useWatch({ control: form.control, name: 'pieces' });

  // Starts stock counted in pieces in its piece unit, until another unit is picked
  const handleQuantSelect = (option: QuantOption) => {
    const { packUomId } = option.additionals;
    if (packUomId && !form.getFieldState('uomId').isDirty) form.setValue('uomId', packUomId);
  };

  const mutation = useAddChangeStockAdjustmentLine(adjustmentId, { onSuccess: (line) => onSuccess(line.id) });

  return (
    <Form
      form={form}
      mutation={mutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={(data) => ({
        quantId: data.quantId,
        uomId: data.uomId,
        ...changeQuantityPayload(data, rules.byPieces),
      })}
    >
      <QuantSelector
        name="quantId"
        label="Quant (Lot @ Location)"
        placeholder="Pick the quant"
        inventoryItemId={inventoryItemId}
        context={quantPicker}
        onOptionSelect={handleQuantSelect}
      />
      {changeQuantityFields({ inventoryItemId, rules, pieces, unitPicker, unitLocked: isItem })}
      {isItem && <p className="text-xs text-muted-foreground">Pick serials to fulfill the quantity above.</p>}

      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit">Add Line</Button>
      </DialogActions>
    </Form>
  );
};

export const AddChangeLineDialog = ({
  adjustmentId,
  inventoryItemId,
  primaryUomId,
  tracking,
  adjustmentType,
  handle,
  onAdded,
}: {
  adjustmentId: string;
  inventoryItemId: string;
  primaryUomId: string;
  tracking: InventoryTracking;
  adjustmentType: StockAdjustmentType;
  handle: ReturnType<typeof useDialog>;
  onAdded?: (lineId: string) => void;
}) => (
  <Dialog
    handle={handle}
    icon={ClipboardMinus}
    title="Add Line"
    description="Pick a quant and enter the quantity for this line."
    content={(close) => (
      <AddChangeLineForm
        adjustmentId={adjustmentId}
        inventoryItemId={inventoryItemId}
        primaryUomId={primaryUomId}
        tracking={tracking}
        adjustmentType={adjustmentType}
        onSuccess={(lineId) => {
          onAdded?.(lineId);
          close();
        }}
        onCancel={close}
      />
    )}
  />
);
