import { Badge } from '@vritti/quantum-ui/Badge';
import { cn } from '@vritti/quantum-ui/cn';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import type { SelectedOption, SelectOption, SingleSelectOptionRenderProps } from '@vritti/quantum-ui/Select';
import { Check, Star } from 'lucide-react';
import type React from 'react';
import type { SupplierSelectFields } from '@/schemas/suppliers';

export const PRICED_SUPPLIER_ADDITIONAL_KEYS = 'suppliesItem,isPreferred,itemPrice,soldUomIds,leadTimeDays';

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
  SelectOption<Pick<SupplierSelectFields, 'suppliesItem' | 'isPreferred' | 'itemPrice'>>
> & {
  description: string;
  uomSymbol: string;
};

// Renders a supplier option for an item: its name, a preferred mark, and its price today or why it has none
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
        <span className="flex items-center gap-1.5">
          <span className="truncate">{option.label || '—'}</span>
          {option.additionals.isPreferred && (
            <Badge variant="success" className="shrink-0">
              <Star className="size-3" />
              Preferred
            </Badge>
          )}
        </span>
        {description && <span className="mt-0.5 block truncate text-xs text-muted-foreground">{description}</span>}
      </span>
      <span className="shrink-0 text-right">
        {price ? (
          <>
            <span className="block font-mono text-sm tabular-nums">
              {fmt.currency(price.unitPrice).primary} / {price.uomSymbol}
            </span>
            <span className="block text-xs text-muted-foreground">
              {price.schemeBuyQty !== null && price.schemeFreeQty !== null && (
                <>
                  {'Scheme '}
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
