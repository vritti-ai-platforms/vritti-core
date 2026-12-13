import { cn } from '@vritti/quantum-ui/cn';
import { StringCell } from '@vritti/quantum-ui/DataTable';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import type { SingleSelectOptionRenderProps } from '@vritti/quantum-ui/Select';
import { Typography } from '@vritti/quantum-ui/Typography';
import { Check } from 'lucide-react';
import type React from 'react';
import type { FreeStockInventoryItemOption } from './InventoryItemSelector';

// An item picked to take from a site's stock: its name and SKU over how much of it is free there in its unit, or that
// none is
export function InventoryItemFreeStockOptionRow({
  option,
  selected,
  onSelect,
}: SingleSelectOptionRenderProps<FreeStockInventoryItemOption>) {
  const fmt = useFormatters();
  const { freeStock, uomSymbol } = option.additionals;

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
        'relative flex w-full cursor-default flex-col gap-0.5 rounded-md py-2 pr-8 pl-2 text-sm outline-hidden select-none',
        option.disabled
          ? 'cursor-not-allowed opacity-60'
          : 'hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent',
        selected && 'bg-accent/50',
      )}
      onClick={option.disabled ? undefined : onSelect}
      onKeyDown={handleKeyDown}
    >
      <span className="flex min-w-0 items-baseline gap-2">
        <span className="truncate font-medium">{option.label}</span>
        {option.description && (
          <StringCell value={option.description} mono className="inline shrink-0 text-muted-foreground text-xs" />
        )}
      </span>
      {freeStock > 0 ? (
        <Typography variant="caption" intent="muted">
          <span className="font-mono tabular-nums">{fmt.number(freeStock).primary}</span> {uomSymbol} free
        </Typography>
      ) : (
        <Typography variant="caption" intent="warning">
          None free
        </Typography>
      )}
      <span className="absolute top-2.5 right-2 flex size-4 items-center justify-center">
        {selected && <Check className="size-4" />}
      </span>
    </div>
  );
}
