import { Alert } from '@vritti/quantum-ui/Alert';
import { Button } from '@vritti/quantum-ui/Button';
import { RefreshCw } from 'lucide-react';
import type React from 'react';
import { type MissingCostBasis, MissingCostBasisValues, type MissingDeliveryCostBasis } from '@/schemas/delivery-costs';
import type { PurchaseOrdersBinding } from '../../bindings';

const BASIS_LABELS: Record<MissingCostBasis, string> = {
  WEIGHT: 'a weight',
  NET_WEIGHT: 'a net weight',
  VOLUME: 'a volume',
  CONVERSION: 'a conversion',
};

// What an item is missing, in a few words
function missingText({ basis, uomSymbol }: MissingDeliveryCostBasis): string {
  return basis === MissingCostBasisValues.CONVERSION && uomSymbol !== null
    ? `a conversion to ${uomSymbol}`
    : BASIS_LABELS[basis];
}

interface MissingCostBasisAlertProps {
  binding: PurchaseOrdersBinding;
  purchaseOrderId: string;
  missing: MissingDeliveryCostBasis[];
  lockedReason: string | undefined;
}

// Names the items whose costs can't be worked out and what each needs, and works the costs out again once it was added
export const MissingCostBasisAlert: React.FC<MissingCostBasisAlertProps> = ({
  binding,
  purchaseOrderId,
  missing,
  lockedReason,
}) => {
  const workOutMutation = binding.useWorkOutDeliveryCostsAgain();
  const isAnyNowKnown = missing.some((each) => each.isNowKnown);

  return (
    <Alert
      variant="warning"
      title="Some costs can't be worked out yet"
      description={
        <>
          <ul className="list-disc pl-4">
            {missing.map((each) => (
              <li key={`${each.inventoryItemId}:${each.basis}:${each.uomSymbol}`}>
                {each.itemName} {each.isNowKnown ? 'now has' : 'needs'} {missingText(each)}
              </li>
            ))}
          </ul>
          {isAnyNowKnown
            ? 'Work the costs out again to use what was added.'
            : 'Add it on the item in your organization. The order can be sent once every cost is known.'}
        </>
      }
      action={
        !binding.receiveOnly && (
          <Button
            size="sm"
            variant="outline"
            permission={binding.permissions.edit}
            startAdornment={<RefreshCw className="size-4" />}
            isLoading={workOutMutation.isPending}
            disabled={!!lockedReason || !isAnyNowKnown}
            disabledTip={lockedReason ? lockedReason : 'Nothing was added to these items yet'}
            onClick={() => workOutMutation.mutate(purchaseOrderId)}
          >
            Work Out Again
          </Button>
        )
      }
    />
  );
};
