import { Button } from '@vritti/quantum-ui/Button';
import { CurrencyField } from '@vritti/quantum-ui/CurrencyField';
import type { CurrencyCode } from '@vritti/quantum-ui/currency';
import { FormSection } from '@vritti/quantum-ui/Form';
import { TextField } from '@vritti/quantum-ui/TextField';
import { Plus, Trash2 } from 'lucide-react';

interface PriceScalesSectionOptions {
  // The form's quantity breaks, each with the key its row keeps
  rows: { _key: string }[];
  onAdd: () => void;
  onRemove: (index: number) => void;
  // The currency of the price the breaks belong to
  currencyCode: CurrencyCode;
  priceLabel?: string;
  disabled?: boolean;
}

// A price's quantity breaks: from each quantity up, the unit price drops (or rises) to the one beside it; a plain
// section rather than a component so <Form> wires each field by name
export function priceScalesSection({
  rows,
  onAdd,
  onRemove,
  currencyCode,
  priceLabel = 'Unit Price',
  disabled = false,
}: PriceScalesSectionOptions) {
  return (
    <FormSection
      title="Quantity Breaks"
      description="Below the first break the unit price applies; each break's price applies from its quantity up."
      contentClassName="flex flex-col gap-2"
    >
      {rows.map((field, index) => (
        <div key={field._key} className="flex items-start gap-2">
          <TextField
            name={`scales.${index}.fromQty`}
            label="From Quantity"
            type="number"
            decimals={3}
            positive
            placeholder="e.g. 100"
            disabled={disabled}
          />
          <CurrencyField
            name={`scales.${index}.unitPrice`}
            label={priceLabel}
            currencyCode={currencyCode}
            disabled={disabled}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="mt-6 text-muted-foreground"
            aria-label="Remove quantity break"
            disabled={disabled}
            onClick={() => onRemove(index)}
          >
            <Trash2 className="size-4" />
          </Button>
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="self-start"
        startAdornment={<Plus className="size-4" />}
        disabled={disabled}
        onClick={onAdd}
      >
        Add Quantity Break
      </Button>
    </FormSection>
  );
}
