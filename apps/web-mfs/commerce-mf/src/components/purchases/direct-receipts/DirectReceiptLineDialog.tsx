import { Button } from '@vritti/quantum-ui/Button';
import { CurrencyField } from '@vritti/quantum-ui/CurrencyField';
import { DetailField, DetailSection } from '@vritti/quantum-ui/DetailField';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { Select, type SelectOption } from '@vritti/quantum-ui/Select';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useMemo } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useBatchUnit } from '@/components/inventory-items/useBatchUnit';
import { pricedByContentField } from '@/components/prices/pricedByContentField';
import { UnitPriceText } from '@/components/prices/UnitPriceText';
import {
  buildDirectReceiptLineSchema,
  type DirectReceiptLineFormData,
  type DirectReceiptLineFormValues,
  type DirectReceiptOpenLine,
} from '@/schemas/direct-receipts';

interface DirectReceiptLineDialogProps {
  openLines: DirectReceiptOpenLine[];
  // The allocations other lines already receive, which this one can't pick again
  takenAllocationIds: string[];
  line?: DirectReceiptLineFormValues;
  onSave: (line: DirectReceiptLineFormData) => void;
  onCancel: () => void;
}

// One line of the receipt: the released allocation it receives, how much in the allocation's unit, and the price it is
// received at when the allocation has none
export const DirectReceiptLineDialog: React.FC<DirectReceiptLineDialogProps> = ({
  openLines,
  takenAllocationIds,
  line,
  onSave,
  onCancel,
}) => {
  const fmt = useFormatters();
  const openLinesById = useMemo(() => new Map(openLines.map((open) => [open.allocationId, open])), [openLines]);
  const schema = useMemo(
    () => buildDirectReceiptLineSchema({ findOpenLine: (id) => openLinesById.get(id) }),
    [openLinesById],
  );
  const form = useForm<DirectReceiptLineFormValues, unknown, DirectReceiptLineFormData>({
    resolver: zodResolver(schema),
    defaultValues: line ?? { pricedByContent: false },
  });
  const allocationId = useWatch({ control: form.control, name: 'allocationId' });
  const picked = allocationId ? openLinesById.get(allocationId) : undefined;
  const pricedByContent = useWatch({ control: form.control, name: 'pricedByContent' });
  const batchUnit = useBatchUnit(picked?.inventoryItemId);

  const options = useMemo<SelectOption[]>(
    () =>
      openLines.map((open) => {
        const isTaken = open.allocationId !== line?.allocationId && takenAllocationIds.includes(open.allocationId);
        return {
          value: open.allocationId,
          label: open.inventoryItemName,
          disabled: open.receiveBlockedReason !== null || isTaken,
          description:
            open.receiveBlockedReason !== null
              ? `Purchasing blocked at this site: ${open.receiveBlockedReason}`
              : isTaken
                ? 'Already on the receipt'
                : [open.purchaseNumber, `${fmt.number(open.openQty).primary} ${open.uomSymbol} left to receive`].join(
                    ' · ',
                  ),
        };
      }),
    [openLines, takenAllocationIds, line, fmt],
  );

  // A newly picked allocation starts at all that is left of it
  const handleAllocationSelect = (option: SelectOption | null) => {
    const open = option ? openLinesById.get(String(option.value)) : undefined;
    form.setValue('pricedByContent', false);
    if (open && !form.getFieldState('uomQty').isDirty) form.setValue('uomQty', open.openQty);
  };

  const unit = picked ? ` (${picked.uomSymbol})` : '';

  return (
    <Form
      form={form}
      onSubmit={(data) => onSave({ ...data, contentUomSymbol: data.pricedByContent ? batchUnit?.symbol : undefined })}
      onCancel={onCancel}
    >
      <FormSection title="Item" contentClassName="block">
        <Select
          name="allocationId"
          label="Item"
          placeholder="Select what arrived"
          searchable
          options={options}
          onOptionSelect={handleAllocationSelect}
          description="The supplier's released allocations of open purchases at this site"
        />
      </FormSection>

      {picked && (
        <DetailSection wrap>
          <DetailField className="px-4 py-2" label="Purchase" type="string" mono value={picked.purchaseNumber} />
          <DetailField className="px-4 py-2" label="Needed By" type="date" value={picked.neededBy} />
          <DetailField className="px-4 py-2" label={`Allocated${unit}`} type="number" value={picked.allocatedQty} />
          <DetailField className="px-4 py-2" label={`Left to Receive${unit}`} type="number" value={picked.openQty} />
          {picked.isPriced && (
            <DetailField
              className="px-4 py-2"
              label="Unit Price"
              type="string"
              value={<UnitPriceText unitPrice={picked.unitPrice} contentPrice={picked.contentPrice} />}
            />
          )}
        </DetailSection>
      )}

      <FormSection title="Received" description="In the allocation's unit">
        <TextField
          name="uomQty"
          label={`Quantity${unit}`}
          type="number"
          decimals={3}
          positive
          nonZero
          placeholder="e.g. 20"
        />
        {picked && !picked.isPriced && pricedByContentField(batchUnit)}
        {picked && !picked.isPriced && (
          <CurrencyField
            name="unitPrice"
            label={`Unit Price per ${pricedByContent && batchUnit ? batchUnit.symbol : picked.uomSymbol}`}
            currencyCode={picked.unitPrice.currency}
            description="The allocation has no price; the receipt orders it at this one"
          />
        )}
      </FormSection>

      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit">{line ? 'Save Line' : 'Add Line'}</Button>
      </DialogActions>
    </Form>
  );
};
