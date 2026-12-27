import { Badge } from '@vritti/quantum-ui/Badge';
import { cn } from '@vritti/quantum-ui/cn';
import type { CurrencyCode } from '@vritti/quantum-ui/currency';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { minorToMajor } from '@vritti/quantum-ui/money';
import type { OrderItemPriceData } from '@/schemas/orders';

interface PriceStepsProps {
  steps: OrderItemPriceData[];
  currencyCode: CurrencyCode;
}

// Why a step is shown without being part of the value
function standingOf(step: OrderItemPriceData): string | undefined {
  if (step.isReplaced) return 'Replaced';
  if (step.isExcluded) return 'Left out';
  if (step.isStatistical) return 'For information';
  return undefined;
}

// How a pricing scheme worked a price out: every step with what it was taken of and what it came to. Amounts arrive
// as minor units and are shown in the currency's own decimals
export const PriceSteps = ({ steps, currencyCode }: PriceStepsProps) => {
  const fmt = useFormatters();
  const amount = (minor: string) =>
    fmt.currency({ currency: currencyCode, value: minorToMajor(minor, currencyCode) }).primary;

  return (
    <div className="divide-y rounded-lg border">
      {steps.map((step) => {
        const standing = standingOf(step);
        const isSubtotal = step.kind === 'SUBTOTAL';
        return (
          <div
            key={`${step.stepNumber}-${step.name}`}
            className={cn('flex items-center justify-between gap-3 px-3 py-2 text-sm', isSubtotal && 'bg-muted/40')}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className={cn(isSubtotal && 'font-medium', standing && 'text-muted-foreground')}>
                  {step.name}
                </span>
                {step.isTax && <Badge variant="outline">Tax</Badge>}
                {standing && <Badge variant="secondary">{standing}</Badge>}
              </div>
              {step.percent !== null && step.basis !== null && (
                <p className="text-muted-foreground text-xs">
                  {fmt.number(step.percent).primary}% of {amount(step.basis)}
                </p>
              )}
            </div>
            <span className={cn('shrink-0 font-mono', standing && 'text-muted-foreground line-through')}>
              {amount(step.value)}
            </span>
          </div>
        );
      })}
    </div>
  );
};
