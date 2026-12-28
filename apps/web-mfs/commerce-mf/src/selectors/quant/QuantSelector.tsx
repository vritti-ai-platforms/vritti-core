import { cn } from '@vritti/quantum-ui/cn';
import type { SelectedOption, SelectorKeys, SingleSelectOptionRenderProps } from '@vritti/quantum-ui/Select';
import { Select, type SelectorDefaults, type SelectorProps, selectorProps } from '@vritti/quantum-ui/Select';
import { Check } from 'lucide-react';
import type React from 'react';
import { piecesText } from '@/schemas/batch-size';
import {
  QuantPickerModeValues,
  type QuantSelectFields,
  type QuantSelectSort,
  type QuantSelectSource,
} from '@/schemas/inventory-item-quants';

const ADDITIONAL_KEYS = 'quantity,symbol,packQty,packUomId,packUomSymbol' as const;

export type QuantOption = SelectedOption<QuantSelectFields, typeof ADDITIONAL_KEYS>;

export type QuantSelectorProps<TKeys extends string = never, TClearable extends boolean = false> =
  | (SelectorProps<QuantSelectFields, TKeys, QuantSelectSource, typeof ADDITIONAL_KEYS, TClearable, QuantSelectSort> & {
      mode?: typeof QuantPickerModeValues.ITEM;
      inventoryItemId: string;
    })
  | (SelectorProps<QuantSelectFields, TKeys, QuantSelectSource, typeof ADDITIONAL_KEYS, TClearable, QuantSelectSort> & {
      mode: typeof QuantPickerModeValues.ALL;
    });

// A quant's row: its label and description over the quantity on hand in the item's unit, and its pieces when counted in them, on the right
function QuantOptionRow({ option, selected, onSelect }: SingleSelectOptionRenderProps<QuantOption>) {
  const { quantity, symbol, packQty, packUomSymbol } = option.additionals;

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelect();
    }
  }

  return (
    <div
      role="option"
      aria-selected={selected}
      tabIndex={0}
      className={cn(
        'relative flex w-full cursor-default items-center gap-2 rounded-md px-2 py-1.5 min-h-11 text-sm outline-hidden select-none',
        'hover:bg-accent hover:text-accent-foreground',
      )}
      onClick={onSelect}
      onKeyDown={handleKeyDown}
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate">{option.label || '—'}</span>
        {option.description && (
          <span className="mt-0.5 block truncate text-xs text-muted-foreground">{option.description}</span>
        )}
      </span>
      <span className="shrink-0 pr-5 text-xs tabular-nums text-muted-foreground">
        {quantity} {symbol}
        {packQty !== null && packUomSymbol !== null && ` · ${piecesText(packQty, packUomSymbol)}`}
      </span>
      <span className="absolute right-2 flex size-3.5 items-center justify-center">
        {selected && <Check className="size-4" />}
      </span>
    </div>
  );
}

const DEFAULTS: SelectorDefaults<QuantSelectFields, typeof ADDITIONAL_KEYS, QuantSelectSource, QuantSelectSort> = {
  fieldKeys: { additionalKeys: ADDITIONAL_KEYS },
  rendering: { renderOption: (row) => <QuantOptionRow {...row} /> },
};

// A quant picker with the quantity on hand of each: item mode lists one item's quants by lot and location, all mode every
// item's by item and lot
export function QuantSelector<TKeys extends string = never, TClearable extends boolean = false>(
  props: QuantSelectorProps<TKeys, TClearable>,
) {
  if (props.mode === QuantPickerModeValues.ALL) {
    const { mode, fieldKeys, ...rest } = props;
    return (
      <Select<
        QuantSelectFields,
        SelectorKeys<TKeys, typeof ADDITIONAL_KEYS>,
        QuantSelectSource,
        TClearable,
        QuantSelectSort
      >
        label="Quant"
        placeholder="Select quant"
        searchable
        {...selectorProps(DEFAULTS, fieldKeys)}
        {...rest}
        optionsEndpoint="commerce-api/select-api/inventory-item-quants"
        params={{ mode }}
      />
    );
  }
  const { mode, inventoryItemId, fieldKeys, ...rest } = props;
  return (
    <Select<
      QuantSelectFields,
      SelectorKeys<TKeys, typeof ADDITIONAL_KEYS>,
      QuantSelectSource,
      TClearable,
      QuantSelectSort
    >
      label="Quant"
      placeholder="Select quant"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...rest}
      optionsEndpoint="commerce-api/select-api/inventory-item-quants"
      params={{ mode: QuantPickerModeValues.ITEM, inventoryItemId }}
    />
  );
}
