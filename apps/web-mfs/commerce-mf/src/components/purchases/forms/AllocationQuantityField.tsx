import { Button } from '@vritti/quantum-ui/Button';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { QuantityField, type QuantityFieldProps } from '@vritti/quantum-ui/QuantityField';
import { forwardRef } from 'react';
import type { AllocationCaps, AllocationUnits } from './useAllocationUnits';

type AllocationQuantityFieldProps = Pick<
  QuantityFieldProps,
  'name' | 'label' | 'value' | 'onChange' | 'onBlur' | 'error'
> & {
  units: AllocationUnits;
  caps: AllocationCaps;
  onAnchorUnitChange: (uomId: string) => void;
};

// An allocation's quantity in any of the item's units, held in its primary unit and read in the unit it is ordered in,
// with the most of that unit the item still needs and a shortcut that fills exactly that
export const AllocationQuantityField = forwardRef<HTMLElement, AllocationQuantityFieldProps>(
  ({ units, caps, onAnchorUnitChange, onChange, ...props }, ref) => {
    const fmt = useFormatters();
    const { anchor, fillPrimaryQty } = caps;
    return (
      <div className="flex flex-col items-start gap-1">
        <QuantityField
          ref={ref}
          {...props}
          onChange={onChange}
          units={units.rules.units}
          primaryUnitId={units.rules.primaryUnitId}
          defaultUnitId={units.defaultUnitId}
          anchorUnitId={anchor?.id}
          onAnchorUnitChange={onAnchorUnitChange}
          allowDecimal={units.allowDecimal}
          cascade={units.cascade}
          loading={units.loading}
          disabled={units.awaitingSupplier}
          description={anchor ? `Up to ${fmt.number(caps.maxQty).primary} ${anchor.symbol}` : undefined}
        />
        <Button
          type="button"
          variant="link"
          size="sm"
          className="h-auto px-0"
          onClick={() => onChange?.(fillPrimaryQty)}
          disabled={units.awaitingSupplier || fillPrimaryQty === undefined}
          disabledTip={
            units.awaitingSupplier
              ? 'Pick a supplier first.'
              : anchor
                ? 'Nothing is left to allocate.'
                : "The item's units are loading."
          }
        >
          Fill remaining
        </Button>
      </div>
    );
  },
);
AllocationQuantityField.displayName = 'AllocationQuantityField';
