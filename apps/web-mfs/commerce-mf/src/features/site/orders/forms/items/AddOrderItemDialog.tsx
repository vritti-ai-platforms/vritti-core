import { Button } from '@vritti/quantum-ui/Button';
import { useContextState } from '@vritti/quantum-ui/ContextBar';
import { CurrencyField } from '@vritti/quantum-ui/CurrencyField';
import { StringCell } from '@vritti/quantum-ui/DataTable';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import type { SelectValue } from '@vritti/quantum-ui/Select';
import { TextField } from '@vritti/quantum-ui/TextField';
import { Typography } from '@vritti/quantum-ui/Typography';
import { zodResolver } from '@vritti/quantum-ui/zod';
import { X } from 'lucide-react';
import type React from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { ItemQuantityField } from '@/components/inventory-items/ItemQuantityField';
import { useAddOrderItems } from '@/hooks/site/orders';
import { useSiteId } from '@/hooks/site/useSiteId';
import {
  type AddOrderItemsFormData,
  type AddOrderItemsFormValues,
  addOrderItemsSchema,
  type OrderDetail,
} from '@/schemas/orders';
import { type FreeStockInventoryItemOption, InventoryItemSelector } from '@/selectors/inventory-item';

interface AddOrderItemDialogProps {
  order: OrderDetail;
  onSuccess: () => void;
  onCancel: () => void;
}

const ROW_GRID = 'grid grid-cols-[minmax(0,1fr)_8rem_10rem_6.5rem_2rem] items-start gap-2';

// Adds inventory items this site carries to the order in one go, each in its stock unit at the price staff set: ticking
// an item in the picker adds its row, unticking it (or its ×) takes the row away
export const AddOrderItemDialog: React.FC<AddOrderItemDialogProps> = ({ order, onSuccess, onCancel }) => {
  const siteId = useSiteId();
  const fmt = useFormatters();
  const itemPicker = useContextState<FreeStockInventoryItemOption>({});
  const form = useForm<AddOrderItemsFormValues, unknown, AddOrderItemsFormData>({
    resolver: zodResolver(addOrderItemsSchema),
    defaultValues: { items: [] },
  });
  const itemRows = useFieldArray({ control: form.control, name: 'items' });
  const addMutation = useAddOrderItems({ onSuccess });
  const rowErrors = form.formState.errors.items;
  const pickedIds = itemRows.fields.map((row) => row.inventoryItemId);
  const optionsById = new Map(itemPicker.selectedOptions.map((option) => [String(option.value), option]));

  // Keeps the rows of items still ticked as they are, drops the unticked ones and starts each newly ticked item at one
  // unit with no tax and no price yet
  function handlePick(values: SelectValue[]) {
    const ticked = values.map(String);
    const unticked = pickedIds.flatMap((id, index) => (ticked.includes(id) ? [] : [index]));
    if (unticked.length > 0) itemRows.remove(unticked);
    const added = ticked.filter((id) => !pickedIds.includes(id));
    if (added.length > 0) {
      itemRows.append(
        added.map((inventoryItemId) => ({ inventoryItemId, quantity: 1, unitPrice: undefined, taxRate: 0 })),
        { shouldFocus: false },
      );
    }
  }

  return (
    <Form
      form={form}
      mutation={addMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ id: order.id, items: data.items })}
    >
      <InventoryItemSelector
        multiple
        clearable
        label="Items"
        placeholder="Search this site's items"
        atSiteId={siteId}
        stockAtSiteId={siteId}
        notOnOrderId={order.id}
        context={itemPicker}
        value={pickedIds}
        onChange={handlePick}
        error={rowErrors?.root?.message}
      />
      {itemRows.fields.length > 0 && (
        <div className="flex flex-col gap-2">
          <div className={`${ROW_GRID} px-2`}>
            <Typography variant="caption" intent="muted">
              Item
            </Typography>
            <Typography variant="caption" intent="muted">
              Quantity
            </Typography>
            <Typography variant="caption" intent="muted">
              Unit Price
            </Typography>
            <Typography variant="caption" intent="muted">
              Tax Rate
            </Typography>
          </div>
          <div className="flex max-h-[45vh] flex-col gap-2 overflow-y-auto">
            {itemRows.fields.map((row, index) => {
              const option = optionsById.get(row.inventoryItemId);
              const itemError = rowErrors?.[index]?.inventoryItemId?.message;
              return (
                <div key={row.id} className={`${ROW_GRID} rounded-lg border p-2`}>
                  <div className="flex min-w-0 flex-col gap-0.5 pt-1.5">
                    {option && (
                      <>
                        <span className="truncate font-medium text-sm">{option.label}</span>
                        <Typography variant="caption" intent="muted" className="truncate">
                          <StringCell value={option.description} mono className="inline" />
                          {' · '}
                          <span className="font-mono tabular-nums">
                            {fmt.number(option.additionals.freeStock).primary}
                          </span>{' '}
                          {option.additionals.uomSymbol} free
                        </Typography>
                      </>
                    )}
                    {itemError && (
                      <Typography variant="caption" intent="error">
                        {itemError}
                      </Typography>
                    )}
                  </div>
                  <ItemQuantityField
                    name={`items.${index}.quantity`}
                    inventoryItemId={row.inventoryItemId}
                    compact
                    positive
                    placeholder="e.g. 2"
                  />
                  <CurrencyField
                    name={`items.${index}.unitPrice`}
                    aria-label="Unit Price"
                    currencyCode={order.currencyCode}
                  />
                  <TextField
                    name={`items.${index}.taxRate`}
                    aria-label="Tax Rate"
                    type="number"
                    step="0.01"
                    placeholder="e.g. 5"
                    endAdornment="%"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className="mt-1"
                    aria-label="Remove item"
                    onClick={() => itemRows.remove(index)}
                  >
                    <X className="size-4" />
                  </Button>
                </div>
              );
            })}
          </div>
        </div>
      )}
      <DialogActions>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="submit"
          loadingText="Adding..."
          disabled={itemRows.fields.length === 0}
          disabledTip="Pick at least one item"
        >
          {itemRows.fields.length > 0 ? `Add ${pluralize('Item', itemRows.fields.length, true)}` : 'Add Items'}
        </Button>
      </DialogActions>
    </Form>
  );
};
