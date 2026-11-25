import { Button } from '@vritti/quantum-ui/Button';
import type { QuantityFieldProps, QuantityUnit } from '@vritti/quantum-ui/QuantityField';
import type React from 'react';
import type { FieldValues, Path, UseFormReturn } from 'react-hook-form';
import { ItemQuantityField } from '@/components/inventory-items/ItemQuantityField';
import type { ItemUnits } from '@/components/inventory-items/useItemUnits';
import type { AllocationCaps } from './allocationCaps';

type AllocationQuantityFieldProps<TForm extends FieldValues> = Pick<
  QuantityFieldProps,
  'name' | 'label' | 'value' | 'onChange' | 'onBlur' | 'error'
> & {
  // The allocation form, which keeps the unit the quantity is ordered in as uomId
  form: UseFormReturn<TForm>;
  inventoryItemId: string;
  // The units the item may be bought in from the supplier; every unit of the item without them
  uomIds: string[] | undefined;
  // No supplier picked yet: the field and its shortcut wait
  awaitingSupplier?: boolean;
  caps: AllocationCaps;
  // The units the field loaded, which the form's rules and caps work with
  onUnitsChange: (units: ItemUnits) => void;
  // The unit picked in the field and the one it read in before, after the form holds it
  onUnitChange?: (unit: QuantityUnit, previousUnit: QuantityUnit | undefined) => void;
  ref?: React.Ref<HTMLElement>;
};

// An allocation's quantity in the units the item is bought in from the supplier, held in its primary unit and read in
// the unit it is ordered in, marked with the most the item still needs (which the form's schema enforces) and a shortcut
// that fills exactly that
export const AllocationQuantityField = <TForm extends FieldValues>({
  awaitingSupplier = false,
  caps,
  onChange,
  ...props
}: AllocationQuantityFieldProps<TForm>) => (
  <div className="flex flex-col items-start gap-1">
    <ItemQuantityField
      {...props}
      unitName={'uomId' as Path<TForm>}
      disabled={awaitingSupplier}
      onChange={onChange}
      max={caps.maxPrimaryQty}
      positive
      nonZero
    />
    <Button
      type="button"
      variant="link"
      size="sm"
      className="h-auto px-0"
      onClick={() => onChange?.(caps.fillPrimaryQty)}
      disabled={awaitingSupplier || caps.fillPrimaryQty === undefined}
      disabledTip={
        awaitingSupplier
          ? 'Pick a supplier first.'
          : caps.anchor
            ? 'Nothing is left to allocate.'
            : "The item's units are loading."
      }
    >
      Fill remaining
    </Button>
  </div>
);
