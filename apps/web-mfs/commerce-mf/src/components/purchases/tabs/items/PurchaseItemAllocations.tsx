import { Badge } from '@vritti/quantum-ui/Badge';
import { RowActions } from '@vritti/quantum-ui/DataTable';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { Typography } from '@vritti/quantum-ui/Typography';
import { Pencil, Trash2 } from 'lucide-react';
import type React from 'react';
import type {
  InternalSupplyPrice,
  PurchaseDetail,
  PurchaseItemTableRow,
  PurchaseSourcingAllocation,
} from '@/schemas/purchases';
import { InternalSupplyPriceKindValues, LINE_PRICE_SOURCE_LABEL } from '@/schemas/purchases';
import type { ProcessingPurchasesBinding } from '../../bindings';
import { EditAllocationDialog } from '../../forms/EditAllocationDialog';
import { allocationState, releasedAllocationTip } from '../../purchaseState';
import { SUPPLY_PRICE_LABEL } from '../../supplyPrice';

interface PurchaseItemAllocationsProps {
  binding: ProcessingPurchasesBinding;
  purchase: PurchaseDetail;
  item: Pick<
    PurchaseItemTableRow,
    | 'id'
    | 'inventoryItemId'
    | 'siteId'
    | 'inventoryItemName'
    | 'primaryUomSymbol'
    | 'primaryQty'
    | 'allocatedPrimaryQty'
    | 'sourcingRulesRequired'
  >;
  allocations: PurchaseSourcingAllocation[];
  readOnly: boolean;
}

// An item's allocations: the supplier and where its allocation stands, the ordering unit and quantity, the price and the
// quotation it came from; editable until it is released, and only a record once the purchase is closed
export const PurchaseItemAllocations: React.FC<PurchaseItemAllocationsProps> = ({
  binding,
  purchase,
  item,
  allocations,
  readOnly,
}) => {
  const fmt = useFormatters();
  const unpricedText = (supplyPrice: InternalSupplyPrice | null, perUnit: string) => {
    if (supplyPrice === null) return 'Priced on the supplier invoice';
    if (supplyPrice.kind === InternalSupplyPriceKindValues.NONE) return supplyPrice.reason;
    return `${fmt.currency(supplyPrice.unitPrice).primary} ${perUnit}`;
  };
  const removeMutation = binding.processing.useRemoveAllocation();
  const lockTip = releasedAllocationTip(purchase);
  if (allocations.length === 0) {
    return (
      <Typography variant="caption" intent="muted">
        Not allocated
      </Typography>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {allocations.map((allocation) => {
        const state = allocationState(allocation);
        return (
          <div key={allocation.id} className="flex flex-wrap items-center gap-2">
            <Badge variant="outline">{allocation.supplierName}</Badge>
            <Badge variant={state.variant}>{state.label}</Badge>
            <span className="font-mono text-sm">
              {`${fmt.number(allocation.uomQty).primary} ${allocation.uomSymbol} = ${fmt.number(allocation.primaryUomQty).primary} ${item.primaryUomSymbol}`}
            </span>
            <span className="font-mono text-sm text-muted-foreground">
              {allocation.isPriced
                ? `${fmt.currency(allocation.unitPrice).primary} / ${allocation.uomSymbol}`
                : unpricedText(allocation.supplyPrice, `/ ${allocation.uomSymbol}`)}
            </span>
            {allocation.contentPrice && (
              <span className="text-sm text-muted-foreground">
                {`${fmt.currency(allocation.contentPrice.unitPrice).primary} per ${allocation.contentPrice.uomSymbol}`}
              </span>
            )}
            {allocation.supplyPrice && allocation.supplyPrice.kind !== InternalSupplyPriceKindValues.NONE && (
              <Badge variant="outline">{SUPPLY_PRICE_LABEL[allocation.supplyPrice.kind]}</Badge>
            )}
            {allocation.priceSource && (
              <Badge variant="outline">{LINE_PRICE_SOURCE_LABEL[allocation.priceSource]}</Badge>
            )}
            {allocation.orderDate && (
              <span className="text-sm text-muted-foreground">{`Order date ${fmt.date(allocation.orderDate).primary}`}</span>
            )}
            {allocation.quotationNumber && <Badge variant="outline">{allocation.quotationNumber}</Badge>}
            {!readOnly && (
              <RowActions
                actions={[
                  {
                    id: 'edit',
                    icon: Pencil,
                    label: 'Edit',
                    permission: binding.processing.permissions.allocate,
                    disabled: !allocation.isEditable,
                    disabledTip: lockTip,
                    dialog: {
                      title: 'Edit Allocation',
                      description: `Change what ${allocation.supplierName} supplies of ${item.inventoryItemName}.`,
                      className: 'max-w-2xl',
                      content: (close) => (
                        <EditAllocationDialog
                          binding={binding}
                          purchase={purchase}
                          item={item}
                          allocation={allocation}
                          onSuccess={close}
                          onCancel={close}
                        />
                      ),
                    },
                  },
                  {
                    id: 'remove',
                    icon: Trash2,
                    label: 'Remove',
                    variant: 'destructive',
                    permission: binding.processing.permissions.allocate,
                    disabled: !allocation.isEditable,
                    disabledTip: lockTip,
                    confirm: {
                      title: `Remove ${allocation.supplierName}'s allocation?`,
                      description: `${item.inventoryItemName} is no longer sourced from ${allocation.supplierName} for this allocation.`,
                      confirmLabel: 'Remove',
                      variant: 'destructive',
                    },
                    onClick: () => removeMutation.mutateAsync({ id: purchase.id, allocationId: allocation.id }),
                  },
                ]}
              />
            )}
          </div>
        );
      })}
    </div>
  );
};
