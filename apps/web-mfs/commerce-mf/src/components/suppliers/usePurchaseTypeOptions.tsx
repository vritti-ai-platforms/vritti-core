import type { RadioOption } from '@vritti/quantum-ui/RadioGroup';
import { useMemo } from 'react';
import { PurchaseStepChips } from '@/components/purchases/PurchaseStepChips';
import { upcomingFlow } from '@/components/purchases/purchaseState';
import { useOfferedPurchaseTypes, usePurchaseTypes } from '@/hooks/organization/purchase-types';
import type { PurchaseType, PurchaseTypeOption } from '@/schemas/purchases';

// The purchase type cards a supplier's enrollment picks from, each with its flow's steps: those the server offers a
// supplier of its kind (a stock transfer alone for a site of ours), and the one the enrollment already has though it is
// not offered, so it keeps reading
export function usePurchaseTypeOptions(isInternal: boolean, current?: PurchaseType | null): RadioOption[] {
  const { data: offered } = useOfferedPurchaseTypes(isInternal);
  const { typeOf } = usePurchaseTypes();
  return useMemo(() => {
    const kept = typeOf(current);
    const types: PurchaseTypeOption[] =
      kept && offered && !offered.some((type) => type.value === kept.value) ? [...offered, kept] : (offered ?? []);
    return types.map((type) => ({
      value: type.value,
      label: type.available ? type.label : `${type.label} (not available yet)`,
      description: (
        <span className="flex flex-col gap-2 pt-1">
          <PurchaseStepChips steps={upcomingFlow(type.steps)} />
          <span>{type.description}</span>
        </span>
      ),
    }));
  }, [offered, typeOf, current]);
}
