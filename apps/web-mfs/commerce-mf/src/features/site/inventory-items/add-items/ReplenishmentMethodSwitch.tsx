import { Button } from '@vritti/quantum-ui/Button';
import type React from 'react';
import { type ReplenishmentMethod, ReplenishmentMethodValues } from '@/schemas/site-items';

const METHODS = [
  { value: ReplenishmentMethodValues.MANUAL, label: 'Manual' },
  { value: ReplenishmentMethodValues.REORDER_POINT, label: 'Reorder point' },
] as const;

interface ReplenishmentMethodSwitchProps {
  value: ReplenishmentMethod;
  onChange: (method: ReplenishmentMethod) => void;
}

// The two ways a site restocks an item side by side on a sunken track, the chosen one raised on it as a card: one click to switch, each a button in the tab
// order with its pressed state announced
export const ReplenishmentMethodSwitch: React.FC<ReplenishmentMethodSwitchProps> = ({ value, onChange }) => (
  <fieldset className="grid w-full grid-cols-2 gap-0.5 rounded-lg bg-muted p-0.5">
    <legend className="sr-only">Replenishment method</legend>
    {METHODS.map((method) => (
      <Button
        key={method.value}
        type="button"
        size="xs"
        variant={method.value === value ? 'outline' : 'ghost'}
        aria-pressed={method.value === value}
        className={method.value === value ? 'w-full hover:bg-card dark:hover:bg-input/30' : 'w-full'}
        onClick={() => onChange(method.value)}
      >
        {method.label}
      </Button>
    ))}
  </fieldset>
);
