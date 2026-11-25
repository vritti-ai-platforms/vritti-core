import { QuantityField, type QuantityFieldProps, type QuantityUnit } from '@vritti/quantum-ui/QuantityField';
import type React from 'react';
import { useEffect } from 'react';
import { type FieldValues, type Path, type PathValue, type UseFormReturn, useWatch } from 'react-hook-form';
import { type ItemUnits, useItemUnits } from './useItemUnits';

type BaseProps = Omit<
  QuantityFieldProps,
  | 'units'
  | 'primaryUnitId'
  | 'defaultUnitId'
  | 'anchorUnitIds'
  | 'allowDecimal'
  | 'cascade'
  | 'loading'
  | 'anchorUnitId'
  | 'onAnchorUnitChange'
> & {
  inventoryItemId: string | undefined;
  // The only units it reads in, the primary unit still entered through the breakdown; every unit of the item without it
  uomIds?: string[];
  // The units it loaded, narrowed to those allowed, each time they change: for a form that works with them too, which
  // then needs no units of its own
  onUnitsChange?: (units: ItemUnits) => void;
  ref?: React.Ref<HTMLElement>;
};

type UnitBinding<TForm extends FieldValues> = {
  // The surrounding form, read directly since the form context comes from quantum-ui's own react-hook-form
  form: UseFormReturn<TForm>;
  // The form field the unit it reads in is kept in
  unitName: Path<TForm>;
  // The unit picked in the field and the one it read in before, after the form holds it
  onUnitChange?: (unit: QuantityUnit, previousUnit: QuantityUnit | undefined) => void;
};

export type ItemQuantityFieldProps<TForm extends FieldValues = FieldValues> = BaseProps &
  (UnitBinding<TForm> | { form?: never; unitName?: never; onUnitChange?: never });

// The QuantityField props an item's units decide
function unitProps(units: ItemUnits) {
  return {
    units: units.units,
    primaryUnitId: units.primaryUnitId,
    defaultUnitId: units.defaultUnitId,
    anchorUnitIds: units.uomIds,
    allowDecimal: units.allowDecimal,
    cascade: units.cascade,
    loading: units.loading,
  };
}

// The item's units, reported to the form around the field each time they change
function useReportedItemUnits(
  inventoryItemId: string | undefined,
  uomIds: string[] | undefined,
  onUnitsChange: ((units: ItemUnits) => void) | undefined,
): ItemUnits {
  const units = useItemUnits(inventoryItemId, uomIds);
  useEffect(() => onUnitsChange?.(units), [units, onUnitsChange]);
  return units;
}

// QuantityField fed with an inventory item's units from the API, reading in its display unit where allowed (else the
// smallest unit allowed, through every pack where the item cascades its units) and taking decimals where its primary
// unit does; with a form and a unitName the unit it reads in is a form field too. Another item starts it over
export const ItemQuantityField = <TForm extends FieldValues>({
  form,
  unitName,
  onUnitChange,
  ...props
}: ItemQuantityFieldProps<TForm>) =>
  form && unitName ? (
    <UnitBoundQuantityField form={form} unitName={unitName} onUnitChange={onUnitChange} {...props} />
  ) : (
    <ItemUnitsQuantityField {...props} />
  );

// The quantity alone, reading in the unit picked in it
const ItemUnitsQuantityField = ({ inventoryItemId, uomIds, onUnitsChange, disabled, ...props }: BaseProps) => {
  const units = useReportedItemUnits(inventoryItemId, uomIds, onUnitsChange);
  return (
    <QuantityField key={inventoryItemId} {...props} {...unitProps(units)} disabled={disabled || !inventoryItemId} />
  );
};

// The quantity with the unit it reads in kept in the form — the default unit until another is picked, and again once
// the units allowed no longer hold it; a unit picked checks a submitted quantity again
const UnitBoundQuantityField = <TForm extends FieldValues>({
  form,
  unitName,
  onUnitChange,
  inventoryItemId,
  uomIds,
  onUnitsChange,
  disabled,
  ...props
}: BaseProps & UnitBinding<TForm>) => {
  const units = useReportedItemUnits(inventoryItemId, uomIds, onUnitsChange);
  const uomId: string | undefined = useWatch({ control: form.control, name: unitName });
  const { defaultUnitId, unitById } = units;
  const unit = unitById(uomId);

  useEffect(() => {
    if (!defaultUnitId || unit) return;
    form.setValue(unitName, defaultUnitId as PathValue<TForm, Path<TForm>>);
  }, [form, unitName, defaultUnitId, unit]);

  const handleUnitChange = (nextUomId: string) => {
    const next = unitById(nextUomId);
    if (!next || next === unit) return;
    form.setValue(unitName, next.id as PathValue<TForm, Path<TForm>>, { shouldDirty: true });
    if (form.formState.isSubmitted && props.name) void form.trigger(props.name as Path<TForm>);
    onUnitChange?.(next, unit);
  };

  return (
    <QuantityField
      key={inventoryItemId}
      {...props}
      {...unitProps(units)}
      anchorUnitId={unit?.id}
      onAnchorUnitChange={handleUnitChange}
      disabled={disabled || !inventoryItemId}
    />
  );
};
