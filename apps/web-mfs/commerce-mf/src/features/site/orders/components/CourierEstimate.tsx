import { cn } from '@vritti/quantum-ui/cn';
import { useFormatters, useTheme } from '@vritti/quantum-ui/hooks';
import { Spinner } from '@vritti/quantum-ui/Spinner';
import { useState } from 'react';
import { useOrderShippingEstimates } from '@/hooks/site/orders';
import type { OrderCourierEstimate, OrderCourierOption, OrderShippingEstimates } from '@/schemas/orders';
import { OrderAmount } from './OrderAmount';

const PROVIDER_NAME: Record<string, string> = { shadowfax: 'Shadowfax', delhivery: 'Delhivery' };

// A courier account as staff read it: the provider, the account's label, and Test when it is the provider's test system
export function courierLabel(courier: Pick<OrderCourierOption, 'providerCode' | 'label' | 'mode'>): string {
  const provider = PROVIDER_NAME[courier.providerCode] ?? courier.providerCode;
  return `${provider} · ${courier.label}${courier.mode === 'TEST' ? ' (Test)' : ''}`;
}

// The courier's logo for the active theme, falling back to the light one; nothing when none is on file
export const CourierLogo = ({
  courier,
  className,
}: {
  courier: Pick<OrderCourierOption, 'providerCode' | 'logoLightUrl' | 'logoDarkUrl'>;
  className?: string;
}) => {
  const { theme } = useTheme();
  const src = theme === 'dark' ? (courier.logoDarkUrl ?? courier.logoLightUrl) : courier.logoLightUrl;
  if (!src) return null;
  return (
    <img
      src={src}
      alt={PROVIDER_NAME[courier.providerCode] ?? courier.providerCode}
      className={cn('shrink-0 rounded object-contain', className)}
    />
  );
};

interface CourierEstimatePriceProps {
  estimate: OrderCourierEstimate | undefined;
  estimates: OrderShippingEstimates | undefined;
}

// What a courier would charge for the parcel, or why it gave no price
export const CourierEstimatePrice = ({ estimate, estimates }: CourierEstimatePriceProps) => {
  if (estimate?.status === 'ESTIMATED' && estimate.amount !== null) {
    return (
      <div className="flex items-baseline gap-2">
        <span className="font-semibold text-lg">
          <OrderAmount minor={String(estimate.amount)} currencyCode={estimate.currencyCode} />
        </span>
        <span className="text-muted-foreground text-xs">estimated, with tax</span>
      </div>
    );
  }
  if (estimate?.status === 'NOT_SERVICEABLE') {
    return <span className="text-destructive-ink text-sm">Not serviceable to {estimates?.deliveryPincode}</span>;
  }
  if (estimates && !estimates.deliveryPincode) {
    return <span className="text-muted-foreground text-sm">Add the shipment pincode to see an estimate</span>;
  }
  return <span className="text-muted-foreground text-sm">Estimate not available</span>;
};

// The courier's price for the weight in a booking form. Check prices the parcel again at the weight typed; `readWeightKg`
// validates the form's weight and gives it, or null when it is not valid. A hook, not a component: the Form only binds
// fields written directly in its own children
export function useWeightEstimate(
  orderId: string,
  accountId: string,
  // The weight the card was priced at, in grams; half a kilo was priced when there is none
  initialGrams: number | undefined,
  readWeightKg: () => Promise<number | null>,
) {
  const [checkedGrams, setCheckedGrams] = useState<number>();
  const estimatesQuery = useOrderShippingEstimates(orderId, checkedGrams ?? initialGrams);
  const estimates = estimatesQuery.data;

  const check = async () => {
    const weightKg = await readWeightKg();
    if (weightKg === null) return;
    const grams = Math.round(weightKg * 1000);
    // The same weight again still asks the couriers, so Check always answers
    if (grams === (checkedGrams ?? initialGrams)) await estimatesQuery.refetch();
    else setCheckedGrams(grams);
  };

  return {
    check,
    isChecking: estimatesQuery.isFetching,
    isLoading: estimatesQuery.isLoading,
    estimates,
    estimate: estimates?.estimates.find((entry) => entry.accountId === accountId),
  };
}

type WeightEstimateResultProps = Pick<ReturnType<typeof useWeightEstimate>, 'isLoading' | 'estimate' | 'estimates'>;

// The courier's price under the weight field, and the weight it was priced at
export const WeightEstimateResult = ({ isLoading, estimate, estimates }: WeightEstimateResultProps) => {
  const fmt = useFormatters();
  return (
    <div className="flex flex-col gap-1 rounded-lg border p-3">
      {isLoading ? (
        <Spinner className="size-4 text-muted-foreground" />
      ) : (
        <CourierEstimatePrice estimate={estimate} estimates={estimates} />
      )}
      {estimates?.deliveryPincode && (
        <span className="text-muted-foreground text-xs">
          {estimates.isDefaultWeight
            ? `Priced at the default ${fmt.number(estimates.weightGrams / 1000).primary} kg. Enter the parcel weight and press Check.`
            : `Priced at ${fmt.number(estimates.weightGrams / 1000).primary} kg.`}
        </span>
      )}
    </div>
  );
};
