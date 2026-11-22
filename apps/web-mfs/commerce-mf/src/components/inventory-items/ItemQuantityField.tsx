import { QuantityField, type QuantityFieldProps } from '@vritti/quantum-ui/QuantityField';
import { forwardRef, useMemo } from 'react';
import { useInventoryItemUnits } from '@/hooks/organization/inventory-items';

export type ItemQuantityFieldProps = Omit<
  QuantityFieldProps,
  'units' | 'primaryUnitId' | 'defaultUnitId' | 'allowDecimal' | 'cascade' | 'loading'
> & {
  inventoryItemId: string | undefined;
};

// QuantityField fed with an inventory item's units from the API, reading in its display unit (through every pack where the
// item cascades its units) and taking decimals where its primary unit does; another item starts the field over
export const ItemQuantityField = forwardRef<HTMLElement, ItemQuantityFieldProps>(
  ({ inventoryItemId, disabled, ...props }, ref) => {
    const { data, isLoading } = useInventoryItemUnits(inventoryItemId);
    const units = useMemo(
      () =>
        (data?.units ?? []).map((unit) => ({
          id: unit.uomId,
          name: unit.name,
          symbol: unit.symbol,
          primaryUomQty: unit.primaryUomQty,
          uomQty: unit.uomQty,
          isPack: unit.isPack,
        })),
      [data],
    );
    return (
      <QuantityField
        key={inventoryItemId}
        ref={ref}
        {...props}
        units={units}
        primaryUnitId={data?.primaryUomId ?? ''}
        defaultUnitId={data?.displayUomId}
        allowDecimal={data?.primaryUomAllowDecimal}
        cascade={data?.cascadeUnits}
        loading={isLoading}
        disabled={disabled || !inventoryItemId}
      />
    );
  },
);
ItemQuantityField.displayName = 'ItemQuantityField';
