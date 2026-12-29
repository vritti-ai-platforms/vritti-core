import { Alert } from '@vritti/quantum-ui/Alert';
import { Badge, type BadgeProps } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@vritti/quantum-ui/Card';
import { DetailField } from '@vritti/quantum-ui/DetailField';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { Empty } from '@vritti/quantum-ui/Empty';
import { useConfirm, useDataDialog, useDialog, useFormatters } from '@vritti/quantum-ui/hooks';
import { Pencil, Plus, Trash2, Truck, UserRoundPen, Wallet } from 'lucide-react';
import type React from 'react';
import { DeliveryCostRate } from '@/components/delivery-costs/DeliveryCostRate';
import {
  DELIVERY_COST_CATEGORY_LABELS,
  DeliveryCostCalculationValues,
  type DeliveryCostCategory,
  type DeliveryCostReceipt,
  isPerUnitDeliveryCost,
  type PurchaseOrderDeliveryCost,
} from '@/schemas/delivery-costs';
import type { PurchaseOrderDetail } from '@/schemas/purchase-orders';
import { rateOfRatio } from '@/utils/exchangeRatio';
import type { PurchaseOrdersBinding } from '../../bindings';
import { ChangeConversionRateDialog } from '../../forms/ChangeConversionRateDialog';
import { linesLockedReason } from '../line-items/LineItemsTab';
import { CostAmountField } from './CostAmountField';
import { AddDeliveryCostDialog, ChangeReceiptPayeeDialog, EditDeliveryCostDialog } from './DeliveryCostDialogs';
import { MissingCostBasisAlert } from './MissingCostBasisAlert';

interface DeliveryCostsTabProps {
  binding: PurchaseOrdersBinding;
  purchaseOrder: PurchaseOrderDetail;
}

const INTERNAL_ORDER_TIP =
  "An order to one of our own sites is priced by that company's catalog and carries no delivery costs.";

// Why a line takes nothing of a cost charged per unit
function notCountedText(cost: PurchaseOrderDeliveryCost): string {
  if (cost.calculation === DeliveryCostCalculationValues.PER_QUANTITY) return `Cannot be counted in ${cost.uomSymbol}`;
  return cost.calculation === DeliveryCostCalculationValues.PER_VOLUME
    ? 'The item has no volume'
    : cost.calculation === DeliveryCostCalculationValues.PER_NET_WEIGHT
      ? 'The item has no net weight'
      : 'The item has no weight';
}

// Where a cost on the order came from, in a few words
function sourceOf(cost: PurchaseOrderDeliveryCost): string {
  if (!cost.fromSupplierTerms) return 'Entered on this order';
  return cost.isChanged ? "From the supplier's terms, changed on this order" : "From the supplier's terms";
}

const CATEGORY_BADGES: Record<DeliveryCostCategory, BadgeProps['variant']> = {
  FREIGHT: 'info',
  INSURANCE: 'secondary',
  CUSTOMS: 'warning',
};

// The order's freight, insurance and customs apart from its goods: each cost with what every line takes of it, what
// goods receipts have taken and who is owed it, and what invoices have settled. Costs change while the order's lines
// can
export const DeliveryCostsTab: React.FC<DeliveryCostsTabProps> = ({ binding, purchaseOrder }) => {
  const fmt = useFormatters();
  const confirm = useConfirm();
  const { data, isLoading } = binding.useDeliveryCosts(purchaseOrder.id);
  const addDialog = useDialog();
  const editDialog = useDataDialog<PurchaseOrderDeliveryCost>();
  const payeeDialog = useDataDialog<{ category: DeliveryCostCategory; receipt: DeliveryCostReceipt }>();
  const rateDialog = useDataDialog<PurchaseOrderDeliveryCost>();
  const removeMutation = binding.useRemoveDeliveryCost();
  const isInternal = purchaseOrder.supplyingSiteId !== null;
  const lockedReason = isInternal ? INTERNAL_ORDER_TIP : linesLockedReason(purchaseOrder);
  const { edit } = binding.permissions;

  const addAction = !binding.receiveOnly && (
    <Button
      size="sm"
      permission={edit}
      startAdornment={<Plus className="size-4" />}
      disabled={!!lockedReason}
      disabledTip={lockedReason}
      onClick={addDialog.open}
    >
      Add Delivery Cost
    </Button>
  );

  const removeCost = (cost: PurchaseOrderDeliveryCost) =>
    confirm({
      title: `Remove this ${DELIVERY_COST_CATEGORY_LABELS[cost.category].toLowerCase()} cost?`,
      description: 'It is taken off the order; the supplier’s terms stay as they are.',
      confirmLabel: 'Remove',
      variant: 'destructive',
      onConfirm: () => removeMutation.mutateAsync({ id: purchaseOrder.id, costId: cost.id }),
    });

  return (
    <div className="flex flex-col gap-6">
      {data && data.missing.length > 0 && (
        <MissingCostBasisAlert
          binding={binding}
          purchaseOrderId={purchaseOrder.id}
          missing={data.missing}
          lockedReason={lockedReason}
        />
      )}
      {data && (
        <Card>
          <CardContent className="grid grid-cols-2 gap-6 pt-6 md:grid-cols-5">
            <DetailField label="Goods" type="currency" value={data.goodsAmount} />
            <CostAmountField label="Freight" value={data.freightAmount} />
            <CostAmountField label="Insurance" value={data.insuranceAmount} />
            <CostAmountField label="Customs" value={data.customsAmount} />
            <CostAmountField
              label="Total"
              value={data.totalAmount}
              exchangeRate={rateOfRatio(purchaseOrder.exchangeRate)}
            />
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Delivery Costs</CardTitle>
          {addAction}
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {!isLoading && data && data.costs.length === 0 && (
            <Empty
              icon={<Truck />}
              title="No delivery costs"
              description={
                isInternal
                  ? INTERNAL_ORDER_TIP
                  : 'Freight, insurance and customs agreed with the supplier are added when the order is made. Add one here when this order differs.'
              }
            />
          )}
          {data?.costs.map((cost) => (
            <div key={cost.id} className="flex flex-col gap-3 rounded-lg border border-border p-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex min-w-0 flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={CATEGORY_BADGES[cost.category]}>
                      {DELIVERY_COST_CATEGORY_LABELS[cost.category]}
                    </Badge>
                    <span className="font-medium">
                      {cost.itemName === null ? 'Every line without its own' : cost.itemName}
                    </span>
                  </div>
                  <div className="text-sm">
                    <DeliveryCostRate rule={cost} />
                  </div>
                  <span className="text-xs text-muted-foreground">
                    Billed by {cost.payeeSupplierName} · {sourceOf(cost)}
                  </span>
                </div>
                {!binding.receiveOnly && (
                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Edit delivery cost"
                      permission={edit}
                      disabled={!!lockedReason}
                      disabledTip={lockedReason}
                      onClick={() => editDialog.open(cost)}
                    >
                      <Pencil className="size-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Remove delivery cost"
                      permission={edit}
                      disabled={!!lockedReason}
                      disabledTip={lockedReason}
                      onClick={() => removeCost(cost)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                <CostAmountField label="On the Order" value={cost.value} />
                <DetailField label="Received" type="currency" value={cost.receivedValue} />
                <DetailField label="Invoiced" type="currency" value={cost.invoicedValue} />
              </div>

              {cost.pendingRateCurrencyCode !== null && (
                <Alert
                  variant="warning"
                  title={`No exchange rate from ${cost.pendingRateCurrencyCode} to ${purchaseOrder.currencyCode}`}
                  description="This cost adds nothing to the order until a rate is set."
                  action={
                    !binding.receiveOnly && (
                      <Button
                        size="sm"
                        variant="outline"
                        permission={edit}
                        disabled={!!lockedReason}
                        disabledTip={lockedReason}
                        onClick={() => rateDialog.open(cost)}
                      >
                        Set Exchange Rate
                      </Button>
                    )
                  }
                />
              )}

              {cost.lines.length > 0 && (
                <ul className="flex flex-col divide-y divide-border text-sm">
                  {cost.lines.map((line) => (
                    <li
                      key={line.purchaseOrderItemId}
                      className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-1.5"
                    >
                      <span className="min-w-0">{line.itemName}</span>
                      <span className="flex flex-wrap items-center gap-3">
                        {isPerUnitDeliveryCost(cost.calculation) && (
                          <span className="text-xs text-muted-foreground">
                            {line.basisQuantity === null
                              ? notCountedText(cost)
                              : `${fmt.number(line.basisQuantity).primary} ${cost.uomSymbol}`}
                          </span>
                        )}
                        {line.value === null ? (
                          <span className="text-muted-foreground">Not known yet</span>
                        ) : (
                          <span className="font-mono">{fmt.currency(line.value).primary}</span>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              )}

              {cost.receipts.length > 0 && (
                <div className="flex flex-col gap-1 rounded-md bg-muted/40 p-3 text-sm">
                  <span className="text-xs font-medium text-muted-foreground">Taken by goods receipts</span>
                  {cost.receipts.map((receipt) => (
                    <div key={receipt.id} className="flex flex-wrap items-center justify-between gap-3">
                      <span className="min-w-0">
                        <span className="font-mono">{receipt.grNumber}</span> · {receipt.itemName} · owed to{' '}
                        {receipt.payeeSupplierName}
                      </span>
                      <span className="flex flex-wrap items-center gap-3">
                        <span className="font-mono">{fmt.currency(receipt.value).primary}</span>
                        <span className="text-xs text-muted-foreground">
                          {fmt.currency(receipt.invoicedValue).primary} invoiced
                        </span>
                        {!binding.receiveOnly && (
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label="Change who bills it"
                            permission={edit}
                            disabled={Number(receipt.invoicedValue.value) > 0}
                            disabledTip="An invoice has settled part of it"
                            onClick={() => payeeDialog.open({ category: cost.category, receipt })}
                          >
                            <UserRoundPen className="size-4" />
                          </Button>
                        )}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </CardContent>
      </Card>

      <Dialog
        handle={addDialog}
        icon={Truck}
        title="Add Delivery Cost"
        description="Freight, insurance or customs for this order, apart from the price of its goods."
        content={(close) => (
          <AddDeliveryCostDialog binding={binding} purchaseOrder={purchaseOrder} onSuccess={close} onCancel={close} />
        )}
      />
      <Dialog
        handle={editDialog}
        icon={Pencil}
        title={(cost) => `Change ${DELIVERY_COST_CATEGORY_LABELS[cost.category]}`}
        description="For this order only; the supplier’s terms stay as they are."
        render={(close, cost) => (
          <EditDeliveryCostDialog
            binding={binding}
            purchaseOrder={purchaseOrder}
            cost={cost}
            onSuccess={close}
            onCancel={close}
          />
        )}
      />
      <Dialog
        handle={rateDialog}
        icon={Wallet}
        title="Set Exchange Rate"
        description="What the currency a delivery cost was agreed in is worth in this order's currency."
        render={(close, cost) => (
          <ChangeConversionRateDialog
            binding={binding}
            purchaseOrder={purchaseOrder}
            currencyCode={cost.pendingRateCurrencyCode === null ? undefined : cost.pendingRateCurrencyCode}
            onSuccess={close}
            onCancel={close}
          />
        )}
      />
      <Dialog
        handle={payeeDialog}
        icon={UserRoundPen}
        title="Change Who Bills It"
        description={({ receipt }) => `What ${receipt.grNumber} took for ${receipt.itemName}.`}
        render={(close, { category, receipt }) => (
          <ChangeReceiptPayeeDialog
            binding={binding}
            purchaseOrder={purchaseOrder}
            category={category}
            receipt={receipt}
            onSuccess={close}
            onCancel={close}
          />
        )}
      />
    </div>
  );
};
