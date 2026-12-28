import { SITE_OUTBOUND_DELIVERIES } from '@vritti/commerce-permissions/outbound-deliveries';
import { Button } from '@vritti/quantum-ui/Button';
import { StringCell } from '@vritti/quantum-ui/DataTable';
import Decimal from '@vritti/quantum-ui/decimal';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { toast } from '@vritti/quantum-ui/Sonner';
import { TextField } from '@vritti/quantum-ui/TextField';
import { decimalsMessage, fitsDecimals } from '@vritti/quantum-ui/zod';
import { Minus, Plus } from 'lucide-react';
import type React from 'react';
import { useState } from 'react';
import type { OutboundDeliveryPackageMaterial } from '@/schemas/outbound-deliveries';
import { amountText } from '../outbound-delivery-packing';

interface MaterialQuantityStepperProps {
  material: OutboundDeliveryPackageMaterial;
  locked: boolean;
  lockedTip: string;
  pending: boolean;
  onRaise: (quantity: number) => void;
  onLower: (quantity: number) => void;
}

const STEP = 1;

// One packaging material's quantity: − and + step by one, and the amount between them can be typed, with no more
// decimals than the material's unit takes. A typed amount is saved on blur or Enter: more goes straight in, less asks
// where the rest goes, and anything that isn't a valid amount goes back to the saved quantity
export const MaterialQuantityStepper: React.FC<MaterialQuantityStepperProps> = ({
  material,
  locked,
  lockedTip,
  pending,
  onRaise,
  onLower,
}) => {
  const fmt = useFormatters();
  const [draft, setDraft] = useState<number | null>(null);
  const lower = new Decimal(material.quantity).minus(STEP).toNumber();

  // Checks the typed amount against the unit and sends it the way − or + would; the field then shows the saved quantity
  const commit = () => {
    if (draft === null) return;
    setDraft(null);
    if (Number.isNaN(draft)) {
      toast.error('Quantity Not Changed', { description: 'Enter a quantity, or use Remove to take it all out.' });
      return;
    }
    const typed = new Decimal(draft);
    if (!fitsDecimals(draft, material.decimals)) {
      toast.error('Quantity Not Changed', {
        description: `${material.name}: ${decimalsMessage(material.decimals).toLowerCase()}.`,
      });
      return;
    }
    if (typed.lessThanOrEqualTo(0)) {
      toast.error('Quantity Too Low', {
        description: `Keep at least ${material.decimals === 0 ? '1' : 'some'}; use Remove to take it all out.`,
      });
      return;
    }
    if (typed.equals(material.quantity)) return;
    if (typed.greaterThan(material.quantity)) onRaise(typed.toNumber());
    else onLower(typed.toNumber());
  };

  return (
    <div className="flex w-fit items-center gap-1">
      <Button
        variant="outline"
        size="icon-sm"
        aria-label={`Less ${material.name}`}
        permission={SITE_OUTBOUND_DELIVERIES.packages.edit}
        disabled={locked || lower <= 0 || pending}
        disabledTip={locked ? lockedTip : lower <= 0 ? 'Use Remove to take it all out' : undefined}
        onClick={() => onLower(lower)}
      >
        <Minus className="size-4" />
      </Button>
      {locked ? (
        <StringCell
          value={amountText(fmt, material.quantity, material.uomSymbol)}
          mono
          className="min-w-16 text-center"
        />
      ) : (
        <div className="w-64">
          <TextField
            type="number"
            aria-label={`${material.name} quantity`}
            positive
            decimals={material.decimals}
            endAdornment={material.uomSymbol}
            className="font-mono"
            value={draft ?? material.quantity}
            permission={SITE_OUTBOUND_DELIVERIES.packages.edit}
            disabled={pending}
            onChange={(value: unknown) => setDraft(typeof value === 'number' ? value : Number.NaN)}
            onBlur={commit}
            onKeyDown={(event) => {
              if (event.key === 'Enter') event.currentTarget.blur();
            }}
          />
        </div>
      )}
      <Button
        variant="outline"
        size="icon-sm"
        aria-label={`More ${material.name}`}
        permission={SITE_OUTBOUND_DELIVERIES.packages.edit}
        disabled={locked || pending}
        disabledTip={locked ? lockedTip : undefined}
        onClick={() => onRaise(new Decimal(material.quantity).plus(STEP).toNumber())}
      >
        <Plus className="size-4" />
      </Button>
    </div>
  );
};
