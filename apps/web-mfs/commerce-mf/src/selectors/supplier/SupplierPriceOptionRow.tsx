import { Badge } from '@vritti/quantum-ui/Badge';
import { cn } from '@vritti/quantum-ui/cn';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import type { SelectedOption, SelectOption, SingleSelectOptionRenderProps } from '@vritti/quantum-ui/Select';
import { Check, Star } from 'lucide-react';
import type React from 'react';
import {
  type SupplierItemPrice,
  SupplierPickerPriceSourceValues,
  type SupplierSelectFields,
} from '@/schemas/suppliers';

export const PRICED_SUPPLIER_ADDITIONAL_KEYS =
  'suppliesItem,isPreferred,itemPrice,itemPriceSource,itemPriceNote,itemDeliveryCost,soldUomIds,leadTimeDays';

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
// the unit when given (a header filter named pricedUomId sends it otherwise) and how much of that unit is ordered,
// which each price is then also worked out for
export function pricedSupplierParams(
  pricedItemId: string,
  pricedUomId: string | undefined,
  pricedQuantity: number | undefined,
) {
  return {
    pricedItemId,
    supplyingInventoryItemIds: pricedItemId,
    ...(pricedUomId ? { pricedUomId } : {}),
    ...(pricedQuantity ? { pricedQuantity } : {}),
  };
}

// What a supplier's price charges for one unit: at the quantity the picker asked for when it gave one, else below
// its first quantity break
export function chargedUnitPrice(price: SupplierItemPrice): SupplierItemPrice['unitPrice'] {
  return price.quantityUnitPrice ? price.quantityUnitPrice : price.unitPrice;
}

// The price a form takes from a supplier's price, at the quantity the picker asked for: what the content costs for a
// price of the content
export function chargedPriceEntry(price: SupplierItemPrice): Pick<SupplierItemPrice, 'unitPrice'> & {
  pricedByContent: boolean;
} {
  if (!price.contentPrice) return { unitPrice: chargedUnitPrice(price), pricedByContent: false };
  return {
    unitPrice: price.quantityContentUnitPrice ? price.quantityContentUnitPrice : price.contentPrice.unitPrice,
    pricedByContent: true,
  };
}

type SupplierPriceOptionRowProps = SingleSelectOptionRenderProps<
  SelectOption<
    Pick<
      SupplierSelectFields,
      'suppliesItem' | 'isPreferred' | 'itemPrice' | 'itemPriceSource' | 'itemPriceNote' | 'itemDeliveryCost'
    >
  >
> & {
  description: string;
  uomSymbol: string;
};

// Why an option shows no price: one of our sites says why its catalog gives none, an outside supplier does not sell the
// item or has no price in the unit
function noPriceReason(
  additionals: Pick<SupplierSelectFields, 'suppliesItem' | 'itemPriceSource' | 'itemPriceNote'>,
  uomSymbol: string,
): string {
  if (additionals.itemPriceSource === SupplierPickerPriceSourceValues.CATALOG) {
    return additionals.itemPriceNote ? additionals.itemPriceNote : 'No catalog price';
  }
  return additionals.suppliesItem ? `No price per ${uomSymbol}` : "Doesn't supply this item";
}

// Renders a supplier option for an item: its name, a preferred mark, and its price — an outside supplier's own, or for
// one of our sites what its company's catalog charges — at the quantity ordered when the picker knows it, with the
// range its quantity breaks span underneath and what its freight and customs bring one unit to; or why it has none
export function SupplierPriceOptionRow({
  option,
  selected,
  onSelect,
  description,
  uomSymbol,
}: SupplierPriceOptionRowProps) {
  const fmt = useFormatters();
  const price = option.additionals.itemPrice;
  const deliveryCost = option.additionals.itemDeliveryCost;
  const fromCatalog = option.additionals.itemPriceSource === SupplierPickerPriceSourceValues.CATALOG;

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
              {fmt.currency(chargedUnitPrice(price)).primary} / {price.uomSymbol}
            </span>
            {price.contentPrice && (
              <span className="block text-xs text-muted-foreground">
                <span className="font-mono">{fmt.currency(chargedPriceEntry(price).unitPrice).primary}</span>
                {` per ${price.contentPrice.uomSymbol}`}
              </span>
            )}
            <span className="block text-xs text-muted-foreground">
              {price.lowestUnitPrice.value !== price.highestUnitPrice.value && (
                <span className="font-mono">
                  {fmt.currency(price.lowestUnitPrice).primary} – {fmt.currency(price.highestUnitPrice).primary}
                  {' by quantity'}
                </span>
              )}
              {fromCatalog && ' Catalog price'}
              {price.lastOrder && (
                <>
                  {' Last order '}
                  <span className="font-mono">{price.lastOrder.poNumber}</span>
                  {` · ${fmt.date(price.lastOrder.orderDate).primary}`}
                </>
              )}
              {price.schemeBuyQty !== null && price.schemeFreeQty !== null && (
                <>
                  {' Scheme '}
                  <span className="font-mono">
                    {price.schemeBuyQty}+{price.schemeFreeQty}
                  </span>
                </>
              )}
            </span>
            {deliveryCost && (
              <span className="block text-xs text-muted-foreground">
                {Number(deliveryCost.lineCost.value) > 0 && (
                  <>
                    <span className="font-mono">{fmt.currency(deliveryCost.landedUnitPrice).primary}</span>
                    {' with delivery costs'}
                  </>
                )}
                {deliveryCost.wholeOrderCost && (
                  <>
                    {' + '}
                    <span className="font-mono">{fmt.currency(deliveryCost.wholeOrderCost).primary}</span>
                    {' per order'}
                  </>
                )}
                {deliveryCost.hasUncountedCost && ' · a cost per quantity, weight or volume is not counted'}
                {deliveryCost.unratedCurrencyCodes.length > 0 &&
                  ` · costs in ${deliveryCost.unratedCurrencyCodes.join(', ')} are not counted, no exchange rate`}
              </span>
            )}
          </>
        ) : (
          <span className="text-xs italic text-muted-foreground">{noPriceReason(option.additionals, uomSymbol)}</span>
        )}
      </span>
      <span className="absolute right-2 flex size-4 items-center justify-center">
        {selected && <Check className="size-4" />}
      </span>
    </div>
  );
}
