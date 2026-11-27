import { cn } from '@vritti/quantum-ui/cn';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import type { SelectedOption, SelectOption, SingleSelectOptionRenderProps } from '@vritti/quantum-ui/Select';
import { Check } from 'lucide-react';
import type React from 'react';
import { SupplierPriceLevelValues, type SupplierSelectFields } from '@/schemas/suppliers';

// In priced mode: whether each supplier supplies the picker's item, its price today in the picker's unit, and the units
// it sells the item in
export const PRICED_SUPPLIER_ADDITIONAL_KEYS = 'suppliesItem,itemPrice,soldUomIds';

// A supplier picker's keys in priced mode: its own and the priced ones
export type PricedSupplierKeys<TKeys extends string> = `${TKeys},${typeof PRICED_SUPPLIER_ADDITIONAL_KEYS}`;

// A supplier picker's option in plain mode
export type SupplierOption<TKeys extends string> = SelectedOption<SupplierSelectFields, TKeys>;

// A supplier picker's option in priced mode
export type PricedSupplierOption<TKeys extends string> = SelectedOption<
  SupplierSelectFields,
  PricedSupplierKeys<TKeys>
>;

// The query params a priced picker lists its suppliers for an item with — the item they may supply and price it for,
// and the unit when given; a header filter named pricedUomId sends the unit otherwise
export function pricedSupplierParams(pricedItemId: string, pricedUomId: string | undefined) {
  return { pricedItemId, supplyingInventoryItemIds: pricedItemId, ...(pricedUomId ? { pricedUomId } : {}) };
}

type SupplierPriceOptionRowProps = SingleSelectOptionRenderProps<
  SelectOption<Pick<SupplierSelectFields, 'suppliesItem' | 'itemPrice'>>
> & {
  description: string;
  uomSymbol: string;
};

// A supplier picked for an item: its name over the picker's usual description, and on the right what it charges today
// for the item per the picker's unit, whose level that price is and the free-goods scheme it carries — or that it has no
// price in that unit, or does not supply the item at all
export function SupplierPriceOptionRow({
  option,
  selected,
  onSelect,
  description,
  uomSymbol,
}: SupplierPriceOptionRowProps) {
  const fmt = useFormatters();
  const price = option.additionals.itemPrice;

  function handleKeyDown(e: React.KeyboardEvent) {
    if (option.disabled) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelect();
    }
  }

  return (
    <div
      role="option"
      aria-selected={selected}
      aria-disabled={option.disabled}
      tabIndex={option.disabled ? -1 : 0}
      className={cn(
        'relative flex w-full cursor-default items-center gap-3 rounded-md py-1.5 pr-8 pl-2 text-sm outline-hidden select-none',
        option.disabled
          ? 'cursor-not-allowed opacity-50'
          : 'hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent',
        selected && 'bg-accent/50',
      )}
      onClick={option.disabled ? undefined : onSelect}
      onKeyDown={handleKeyDown}
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate">{option.label || '—'}</span>
        {description && <span className="mt-0.5 block truncate text-xs text-muted-foreground">{description}</span>}
      </span>
      <span className="shrink-0 text-right">
        {price ? (
          <>
            <span className="block font-mono text-sm tabular-nums">
              {fmt.currency(price.unitPrice).primary} / {price.uomSymbol}
            </span>
            <span className="block text-xs text-muted-foreground">
              {price.level === SupplierPriceLevelValues.SITE ? 'Site price' : 'LE price'}
              {price.schemeBuyQty !== null && price.schemeFreeQty !== null && (
                <>
                  {' · Scheme '}
                  <span className="font-mono">
                    {price.schemeBuyQty}+{price.schemeFreeQty}
                  </span>
                </>
              )}
            </span>
          </>
        ) : (
          <span className="text-xs italic text-muted-foreground">
            {!option.additionals.suppliesItem ? "Doesn't supply this item" : `No price per ${uomSymbol}`}
          </span>
        )}
      </span>
      <span className="absolute right-2 flex size-4 items-center justify-center">
        {selected && <Check className="size-4" />}
      </span>
    </div>
  );
}
