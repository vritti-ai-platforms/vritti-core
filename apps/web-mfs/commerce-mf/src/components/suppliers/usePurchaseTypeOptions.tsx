import type { RadioOption } from '@vritti/quantum-ui/RadioGroup';
import { useMemo } from 'react';
import { PurchaseStepChips } from '@/components/purchases/PurchaseStepChips';
import { upcomingFlow } from '@/components/purchases/purchaseState';
import { usePurchaseTypes } from '@/hooks/organization/purchase-types';
import type { PurchaseType } from '@/schemas/purchases';

// The purchase type cards a supplier's enrollment picks from, each with its flow's steps: the types available, and the
// one the enrollment already has though it is not, so it keeps reading
export function usePurchaseTypeOptions(current?: PurchaseType | null): RadioOption[] {
  const { data } = usePurchaseTypes();
  return useMemo(
    () =>
      (data ?? [])
        .filter((type) => type.available || type.value === current)
        .map((type) => ({
          value: type.value,
          label: type.available ? type.label : `${type.label} (not available yet)`,
          description: (
            <span className="flex flex-col gap-2 pt-1">
              <PurchaseStepChips steps={upcomingFlow(type.steps)} />
              <span>{type.description}</span>
            </span>
          ),
        })),
    [data, current],
  );
}
