import { cn } from '@vritti/quantum-ui/cn';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import type { SelectOption, SingleSelectOptionRenderProps } from '@vritti/quantum-ui/Select';
import { Check } from 'lucide-react';
import type React from 'react';
import { SupplierPriceLevelValues, type SupplierPricing, supplierPriceAdditionalsSchema } from '@/schemas/suppliers';

// Each supplier's price today for the picker's item in its unit, and the units the supplier sells that item in
export const SUPPLIER_PRICE_ADDITIONAL_KEYS = 'itemPrice,soldUomIds';

// What a supplier picker prices its options with once it names the item and the unit's symbol: the query params, the
// additional keys to read beside its own, and the option row; its own keys and no params otherwise. The unit itself is
// pricedUomId, or a header filter of that name that sends it
export function supplierPricingProps(
  { pricedItemId, pricedUomId, pricedUomSymbol }: SupplierPricing,
  {
    additionalKeys,
    describe,
  }: { additionalKeys: string; describe: (description: string, option: SelectOption) => string },
): {
  params: { pricedItemId?: string; pricedUomId?: string };
  additionalKeys: string;
  renderOption?: (row: SingleSelectOptionRenderProps) => React.ReactNode;
} {
  if (!pricedItemId || !pricedUomSymbol) return { params: {}, additionalKeys };
  return {
    params: { pricedItemId, ...(pricedUomId ? { pricedUomId } : {}) },
    additionalKeys: [additionalKeys, SUPPLIER_PRICE_ADDITIONAL_KEYS].filter(Boolean).join(','),
    renderOption: (row) => <SupplierPriceOptionRow {...row} describe={describe} uomSymbol={pricedUomSymbol} />,
  };
}

type SupplierPriceOptionRowProps = SingleSelectOptionRenderProps & {
  describe: (description: string, option: SelectOption) => string;
  uomSymbol: string;
};

// A supplier picked for an item: its name over the picker's usual description, and on the right what it charges today
// for the item per the picker's unit, whose level that price is and the free-goods scheme it carries — or that it has no
// price in that unit, or does not supply the item at all
export function SupplierPriceOptionRow({
  option,
  selected,
  onSelect,
  describe,
  uomSymbol,
}: SupplierPriceOptionRowProps) {
  const fmt = useFormatters();
  const parsed = supplierPriceAdditionalsSchema.safeParse(option.additionals);
  const price = parsed.success ? parsed.data.itemPrice : null;
  const description = describe(option.description ?? '', option);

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
            {option.additionals?.suppliesItem === false ? "Doesn't supply this item" : `No price per ${uomSymbol}`}
          </span>
        )}
      </span>
      <span className="absolute right-2 flex size-4 items-center justify-center">
        {selected && <Check className="size-4" />}
      </span>
    </div>
  );
}
