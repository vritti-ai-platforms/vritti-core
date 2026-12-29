import { useQueryClient } from '@tanstack/react-query';
import { useFeaturePaths } from '@vritti/platform-ui';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import {
  type ColumnDef,
  CurrencyCell,
  DataTable,
  NumberCell,
  RowActions,
  StringCell,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import type { DisplayQuantity } from '@vritti/quantum-ui/format';
import { useDialog, useFormatters } from '@vritti/quantum-ui/hooks';
import { IssuesIndicator } from '@vritti/quantum-ui/IssuesIndicator';
import { Tooltip } from '@vritti/quantum-ui/Tooltip';
import {
  Boxes,
  CalendarClock,
  ClipboardList,
  ListTree,
  PackageCheck,
  PackageOpen,
  Pencil,
  Plus,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import type React from 'react';
import { useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { PriceSteps } from '@/components/prices/PriceSteps';
import { purchaseLockTip } from '@/components/purchases/purchaseDocuments';
import {
  PURCHASE_CONFIRMATION_LABELS,
  PURCHASE_INVOICE_MATCHING_LABELS,
  PURCHASE_INVOICING_LABELS,
  PurchaseInvoicingValues,
} from '@/schemas/purchase-controls';
import {
  type PurchaseOrderDetail,
  type PurchaseOrderItemData,
  type PurchaseOrderProblem,
  type PurchaseOrderStatus,
  PurchaseOrderSupplyCostKindValues,
  purchaseOrderStatusConfig,
} from '@/schemas/purchase-orders';
import { LINE_PRICE_SOURCE_LABEL } from '@/schemas/purchases';
import { rateOfRatio } from '@/utils/exchangeRatio';
import { goodsReceiptPath } from '@/utils/featurePaths';
import type { PurchaseOrdersBinding } from '../../bindings';
import { ExpectedDeliveryCell } from '../../ExpectedDeliveryCell';
import { OTHER_GROUP_ORDER_TIP } from '../../otherGroup';
import { TaxDateCell } from '../../TaxDateCell';
import { AddPurchaseOrderItemDialog } from './forms/AddPurchaseOrderItemDialog';
import { PurchaseOrderItemControlsDialog } from './forms/PurchaseOrderItemControlsDialog';
import { UpdatePurchaseOrderItemDialog } from './forms/UpdatePurchaseOrderItemDialog';
import { completionLockedReason, controlsLockedReason, deliveryLimitsText } from './lineControls';
import { lineIssuesSummary, purchaseOrderLineIssues } from './problems/purchaseOrderLineIssues';
import { ScheduleLinesDialog } from './ScheduleLinesDialog';

const LINE_EDITABLE_STATUSES: PurchaseOrderStatus[] = ['DRAFT', 'SENT', 'CONFIRMED'];
const PRICING_LOCKED_TIP = 'A goods receipt of this order is posted, so its supplier, prices and rates are locked.';

// Explains why the order's lines can no longer change, or nothing while they still can
export function linesLockedReason(purchaseOrder: PurchaseOrderDetail): string | undefined {
  if (!purchaseOrder.isCallersGroup) return OTHER_GROUP_ORDER_TIP;
  const purchaseLock = purchaseLockTip(purchaseOrder.purchases);
  if (purchaseLock) return purchaseLock;
  if (purchaseOrder.hasPostedGoodsReceipt) return PRICING_LOCKED_TIP;
  if (LINE_EDITABLE_STATUSES.includes(purchaseOrder.status)) return undefined;
  const statusLabel = purchaseOrderStatusConfig[purchaseOrder.status].label.toLowerCase();
  return `This order is ${statusLabel}, so its lines can no longer change.`;
}

// Whether a quantity in the item's display unit reads as the line's own unit with nothing left over, so the line's
// Unit column already says it
function isInLineUnit(line: PurchaseOrderItemData, qty: DisplayQuantity): boolean {
  return qty.displayUomSymbol === line.orderUomSymbol && qty.remainderPrimaryUomQty === 0;
}

// A counter kept in the item's primary unit: a plain number when it is whole units of the line's own unit, else the
// quantity in the item's display unit with its units
const PrimaryQuantityCell = ({ line, qty }: { line: PurchaseOrderItemData; qty: DisplayQuantity | null }) => {
  const fmt = useFormatters();
  if (qty !== null && isInLineUnit(line, qty)) return <NumberCell value={qty.displayUomQty} />;
  return <span className="font-mono">{fmt.quantity(qty).primary}</span>;
};

// A line quantity in its own unit; a line ordered in a pack unit adds the item's quantity in its display unit under it,
// unless that only repeats the line's own unit
const LineQuantityCell = ({
  line,
  qty,
  primaryQty,
}: {
  line: PurchaseOrderItemData;
  qty: number;
  primaryQty: DisplayQuantity | null;
}) => {
  const fmt = useFormatters();
  const showsDisplayUnit = line.primaryUomQty !== line.uomQty && primaryQty !== null && !isInLineUnit(line, primaryQty);
  return (
    <span className="flex flex-col">
      <NumberCell value={qty} />
      {showsDisplayUnit && (
        <span className="font-mono text-xs text-muted-foreground">{fmt.quantity(primaryQty).primary}</span>
      )}
    </span>
  );
};

interface LineItemsTabProps {
  binding: PurchaseOrdersBinding;
  purchaseOrder: PurchaseOrderDetail;
}

// The order's lines with the free quantity their scheme gives, what is received and still to receive, what is invoiced
// and still to invoice (SAP's PO history), a line marked delivery completed, and what its receipts flagged and its
// invoices hold on them; lines are edited until the order is past confirmation or a receipt of it is posted
export const LineItemsTab: React.FC<LineItemsTabProps> = ({ binding, purchaseOrder }) => {
  const { permissions, invoices } = binding;
  const purchaseOrderId = purchaseOrder.id;
  const lockedReason = linesLockedReason(purchaseOrder);
  const areLinesLocked = lockedReason !== undefined;

  const queryClient = useQueryClient();
  const addItemDialog = useDialog();
  const fmt = useFormatters();
  const navigate = useNavigate();
  const featurePaths = useFeaturePaths();
  const itemsTableQuery = binding.useItemsTable(purchaseOrderId);
  const { data: problems } = binding.useProblems(purchaseOrderId);
  const { data: supplyCost, isLoading: isCostLoading } = binding.useSupplyCost(purchaseOrderId, {
    enabled: purchaseOrder.supplyingSiteId !== null,
  });
  const removeItemMutation = binding.useRemoveItem();
  const setControlsMutation = binding.useSetItemControls();
  const controlsLocked = controlsLockedReason(purchaseOrder);
  const completionLocked = completionLockedReason(purchaseOrder);
  const isOnlyLine = itemsTableQuery.data?.count === 1;

  const problemsByLine = useMemo(
    () => new Map(problems?.lines.map((line) => [line.purchaseOrderItemId, line.problems])),
    [problems],
  );

  const costByLine = useMemo(
    () =>
      supplyCost?.kind === PurchaseOrderSupplyCostKindValues.COST
        ? new Map(supplyCost.lines.map((line) => [line.purchaseOrderItemId, line.cost]))
        : null,
    [supplyCost],
  );
  const isCostHidden = supplyCost?.kind === PurchaseOrderSupplyCostKindValues.NOT_SHOWN;

  // Opens a receipt in the goods receipts feature and an invoice on its own page, which invoices the order's supplier
  const openProblemDocument = useCallback(
    (problem: PurchaseOrderProblem) => {
      if (problem.source === 'GOODS_RECEIPT') {
        const receiptPath = goodsReceiptPath(featurePaths, {
          id: problem.documentId,
          grNumber: problem.documentNumber,
        });
        if (receiptPath) navigate(receiptPath);
      } else if (invoices) {
        const invoice = {
          id: problem.documentId,
          documentNumber: problem.documentNumber,
          supplierId: purchaseOrder.supplierId,
          supplierName: purchaseOrder.supplierName,
        };
        const invoicePath = invoices.invoicePath(featurePaths, invoice);
        if (invoicePath) navigate(invoicePath);
      }
    },
    [navigate, featurePaths, invoices, purchaseOrder.supplierId, purchaseOrder.supplierName],
  );

  const columns = useMemo<ColumnDef<PurchaseOrderItemData>[]>(
    () => [
      {
        accessorKey: 'inventoryItemName',
        header: 'Inventory Item',
        size: 220,
        meta: { grow: true },
        cell: ({ row }) => {
          const lineProblems = problemsByLine.get(row.original.id) ?? [];
          const issues = purchaseOrderLineIssues({
            line: row.original,
            problems: lineProblems,
            formatDate: (date) => `${fmt.date(date).primary}`,
            onOpen: openProblemDocument,
          });
          return (
            <span className="inline-flex items-center gap-1.5">
              <span className="flex flex-col">
                <span>{row.original.inventoryItemName}</span>
                {(row.original.supplierItemName !== null || row.original.supplierItemCode !== null) && (
                  <span className="text-xs text-muted-foreground">
                    {[row.original.supplierItemName, row.original.supplierItemCode].filter(Boolean).join(' · ')}
                  </span>
                )}
              </span>
              {(row.original.deliveryCompleted || row.original.cancelledPrimaryQty > 0) && (
                <Badge variant="secondary">Delivery completed</Badge>
              )}
              {row.original.finalInvoice && <Badge variant="secondary">Final invoice</Badge>}
              <IssuesIndicator
                issues={issues}
                title={row.original.inventoryItemName}
                summary={lineIssuesSummary(issues, lineProblems)}
              />
            </span>
          );
        },
      },
      {
        id: 'quantity',
        header: 'Quantity',
        columns: [
          {
            accessorKey: 'orderUomSymbol',
            header: 'Unit',
            size: 90,
            cell: ({ row }) => <StringCell value={row.original.orderUomSymbol} mono />,
            enableSorting: false,
          },
          {
            accessorKey: 'uomQty',
            header: 'Ordered',
            size: 96,
            cell: ({ row }) => (
              <LineQuantityCell
                line={row.original}
                qty={row.original.uomQty}
                primaryQty={row.original.display.primaryUomQty}
              />
            ),
          },
          {
            accessorKey: 'expectedFreeQty',
            header: 'Free',
            size: 70,
            cell: ({ row }) => (
              <LineQuantityCell
                line={row.original}
                qty={row.original.expectedFreeQty}
                primaryQty={row.original.display.expectedFreePrimaryQty}
              />
            ),
          },
          {
            accessorKey: 'receivedPrimaryQty',
            header: 'Received',
            size: 110,
            cell: ({ row }) => (
              <LineQuantityCell
                line={row.original}
                qty={row.original.receivedQty}
                primaryQty={row.original.display.receivedPrimaryQty}
              />
            ),
          },
          {
            accessorKey: 'openToReceivePrimaryQty',
            header: 'To Receive',
            size: 96,
            enableSorting: false,
            cell: ({ row }) => (
              <PrimaryQuantityCell line={row.original} qty={row.original.display.openToReceivePrimaryQty} />
            ),
          },
        ],
      },
      {
        id: 'invoiced',
        header: 'Invoiced',
        columns: [
          {
            accessorKey: 'invoicedPrimaryQty',
            header: 'Invoiced',
            size: 96,
            cell: ({ row }) => (
              <PrimaryQuantityCell line={row.original} qty={row.original.display.invoicedPrimaryQty} />
            ),
          },
          {
            accessorKey: 'openToInvoicePrimaryQty',
            header: 'To Invoice',
            size: 96,
            enableSorting: false,
            cell: ({ row }) => (
              <PrimaryQuantityCell line={row.original} qty={row.original.display.openToInvoicePrimaryQty} />
            ),
          },
        ],
      },
      {
        id: 'price',
        header: 'Price',
        columns: [
          {
            accessorKey: 'mrp',
            header: 'MRP',
            size: 110,
            cell: ({ row }) => <CurrencyCell value={row.original.mrp} />,
          },
          {
            accessorKey: 'unitPrice',
            header: 'Unit',
            size: 130,
            cell: ({ row }) => {
              const {
                unitPrice,
                isEstimatedPrice,
                sourceUnitPrice,
                contentPrice,
                sourceContentUnitPrice,
                primaryUomUnitPrice,
                uomQty,
                primaryUomQty,
                primaryUomSymbol,
                priceSource,
              } = row.original;
              if (isCostLoading) return <CurrencyCell value={null} />;
              if (isCostHidden) return <span className="text-xs text-muted-foreground">No invoice</span>;
              if (costByLine) {
                const cost = costByLine.get(row.original.id);
                return cost ? (
                  <Tooltip content="What the supplying site values it at today. The goods move at its cost on the day they ship.">
                    <span className="flex w-fit flex-col">
                      <CurrencyCell value={cost.unitCost} />
                      <span className="text-xs text-muted-foreground">Cost price, no invoice</span>
                    </span>
                  </Tooltip>
                ) : (
                  <span className="text-xs text-muted-foreground">No cost price yet</span>
                );
              }
              const isCrossUom = primaryUomQty !== uomQty;
              return (
                <span className="flex flex-col font-mono">
                  <span>{fmt.currency(unitPrice).primary}</span>
                  {isEstimatedPrice && (
                    <Tooltip content="The supplier's invoice brings the actual price.">
                      <Badge variant="outline" className="w-fit font-sans">
                        Estimated
                      </Badge>
                    </Tooltip>
                  )}
                  {contentPrice && (
                    <span className="text-xs text-muted-foreground">
                      {`${fmt.currency(contentPrice.unitPrice).primary} per ${contentPrice.uomSymbol}`}
                    </span>
                  )}
                  {isCrossUom && (
                    <span className="text-xs text-muted-foreground">
                      {`${fmt.currency(primaryUomUnitPrice).primary} / ${primaryUomSymbol}`}
                    </span>
                  )}
                  {sourceUnitPrice && (
                    <span className="text-xs text-muted-foreground">
                      Quoted {fmt.currency(sourceContentUnitPrice ? sourceContentUnitPrice : sourceUnitPrice).primary}
                    </span>
                  )}
                  {priceSource && (
                    <span className="font-sans text-xs text-muted-foreground">
                      {LINE_PRICE_SOURCE_LABEL[priceSource]}
                    </span>
                  )}
                </span>
              );
            },
          },
          {
            accessorKey: 'totalPrice',
            header: 'Total',
            size: 130,
            cell: ({ row }) => {
              if (isCostLoading || isCostHidden) return <CurrencyCell value={null} />;
              if (costByLine) return <CurrencyCell value={costByLine.get(row.original.id)?.totalCost} />;
              return (
                <CurrencyCell value={row.original.totalPrice} exchangeRate={rateOfRatio(purchaseOrder.exchangeRate)} />
              );
            },
          },
        ],
      },
      {
        id: 'dates',
        header: 'Dates',
        columns: [
          {
            accessorKey: 'expectedDeliveryDate',
            header: 'Delivery',
            size: 110,
            cell: ({ row }) => (
              <ExpectedDeliveryCell
                date={row.original.expectedDeliveryDate}
                deliveryNumbers={row.original.inboundDeliveryNumbers}
                deliveryIds={row.original.inboundDeliveryIds}
                deliveryDates={row.original.inboundDeliveryDates}
              />
            ),
          },
          {
            accessorKey: 'taxDate',
            header: 'Tax',
            size: 120,
            cell: ({ row }) => (
              <TaxDateCell date={row.original.taxDate} overridden={row.original.isTaxDateOverridden} />
            ),
          },
        ],
      },
      ...(purchaseOrder.supplyingSiteId === null
        ? [
            {
              id: 'controls',
              header: 'How It Is Bought',
              columns: [
                {
                  accessorKey: 'confirmation',
                  header: 'Sent before the Goods',
                  size: 160,
                  enableSorting: false,
                  cell: ({ row }) => <StringCell value={PURCHASE_CONFIRMATION_LABELS[row.original.confirmation]} />,
                },
                {
                  accessorKey: 'invoicing',
                  header: 'Invoicing',
                  size: 160,
                  enableSorting: false,
                  cell: ({ row }) => (
                    <span className="flex flex-col">
                      <StringCell value={PURCHASE_INVOICING_LABELS[row.original.invoicing]} />
                      {row.original.isEstimatedPrice &&
                        row.original.invoicing === PurchaseInvoicingValues.SELF_INVOICING && (
                          <span className="text-xs text-muted-foreground">Waits for the supplier's invoice</span>
                        )}
                    </span>
                  ),
                },
                {
                  id: 'deliveryLimits',
                  header: 'Quantity Accepted',
                  size: 160,
                  enableSorting: false,
                  cell: ({ row }) => <StringCell value={deliveryLimitsText(row.original)} />,
                },
                {
                  accessorKey: 'invoiceMatching',
                  header: 'Invoice Matched To',
                  size: 150,
                  enableSorting: false,
                  cell: ({ row }) => (
                    <StringCell
                      value={
                        row.original.invoicing === PurchaseInvoicingValues.SUPPLIER_INVOICE
                          ? PURCHASE_INVOICE_MATCHING_LABELS[row.original.invoiceMatching]
                          : null
                      }
                    />
                  ),
                },
              ],
            } satisfies ColumnDef<PurchaseOrderItemData>,
          ]
        : []),
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => (
          <RowActions
            actions={[
              {
                id: 'schedule-lines',
                icon: CalendarClock,
                label: 'Schedule Lines',
                permission: permissions.view,
                dialog: {
                  title: 'Schedule Lines',
                  description: `When ${row.original.inventoryItemName} is due and which purchases it is ordered for.`,
                  className: 'max-w-5xl',
                  content: () => (
                    <ScheduleLinesDialog
                      binding={binding}
                      purchaseOrder={purchaseOrder}
                      line={row.original}
                      isOnlyLine={isOnlyLine}
                    />
                  ),
                },
              },
              {
                id: 'price',
                icon: ListTree,
                label: 'View Price',
                hidden: purchaseOrder.supplyingSiteId === null,
                permission: permissions.view,
                disabled: row.original.priceSteps === null,
                disabledTip:
                  'No catalog has priced this line: no invoice follows between these sites, or it is not priced yet',
                dialog: {
                  title: `Price of ${row.original.inventoryItemName}`,
                  description:
                    "How the supplying company's pricing scheme worked the price out, for everything this order takes of the item.",
                  content: () =>
                    row.original.priceSteps && (
                      <PriceSteps steps={row.original.priceSteps} currencyCode={purchaseOrder.currencyCode} />
                    ),
                },
              },
              {
                id: 'edit',
                icon: Pencil,
                label: 'Edit',
                hidden: binding.receiveOnly,
                permission: permissions.edit,
                disabled: areLinesLocked,
                disabledTip: lockedReason,
                dialog: {
                  title: 'Update Line Item',
                  description: 'Change the quantity, pricing and dates of this line item.',
                  className: 'max-w-3xl',
                  content: (close) => (
                    <UpdatePurchaseOrderItemDialog
                      binding={binding}
                      purchaseOrder={purchaseOrder}
                      item={row.original}
                      onSuccess={close}
                      onCancel={close}
                    />
                  ),
                },
              },
              {
                id: 'controls',
                icon: SlidersHorizontal,
                label: 'Delivery and Invoice',
                hidden: binding.receiveOnly || purchaseOrder.supplyingSiteId !== null,
                permission: permissions.edit,
                disabled: controlsLocked !== undefined,
                disabledTip: controlsLocked,
                dialog: {
                  title: 'Delivery and Invoice',
                  description: `How ${row.original.inventoryItemName} is delivered and invoiced on ${purchaseOrder.poNumber}.`,
                  className: 'max-w-2xl',
                  content: (close) => (
                    <PurchaseOrderItemControlsDialog
                      binding={binding}
                      purchaseOrder={purchaseOrder}
                      item={row.original}
                      onSuccess={close}
                      onCancel={close}
                    />
                  ),
                },
              },
              {
                id: 'delivery-completed',
                icon: row.original.deliveryCompleted ? PackageOpen : PackageCheck,
                label: row.original.deliveryCompleted ? 'Expect More Goods' : 'Mark Delivery Completed',
                hidden: binding.receiveOnly || purchaseOrder.supplyingSiteId !== null,
                permission: permissions.edit,
                disabled: completionLocked !== undefined,
                disabledTip: completionLocked,
                confirm: row.original.deliveryCompleted
                  ? {
                      title: `Expect more ${row.original.inventoryItemName}?`,
                      description: `What is still short counts as on its way again on ${purchaseOrder.poNumber}.`,
                      confirmLabel: 'Expect More Goods',
                    }
                  : {
                      title: `Is the delivery of ${row.original.inventoryItemName} complete?`,
                      description:
                        'No more goods are expected for this line. Goods that still come can be received, and what is short does not go back to its purchase.',
                      confirmLabel: 'Mark Delivery Completed',
                    },
                onClick: () =>
                  setControlsMutation.mutateAsync({
                    id: purchaseOrderId,
                    itemId: row.original.id,
                    deliveryCompleted: !row.original.deliveryCompleted,
                  }),
              },
              {
                id: 'remove',
                icon: Trash2,
                label: 'Remove',
                variant: 'destructive',
                hidden: binding.receiveOnly,
                permission: permissions.edit,
                disabled: areLinesLocked,
                disabledTip: lockedReason,
                confirm: {
                  title: `Remove "${row.original.inventoryItemName}"?`,
                  description: `${row.original.inventoryItemName} will be removed from ${purchaseOrder.poNumber}.`,
                  confirmLabel: 'Remove',
                  variant: 'destructive',
                },
                onClick: () => removeItemMutation.mutateAsync({ id: purchaseOrderId, itemId: row.original.id }),
              },
            ]}
          />
        ),
        enableSorting: false,
        enableHiding: false,
      },
    ],
    [
      binding,
      purchaseOrder,
      areLinesLocked,
      lockedReason,
      permissions.edit,
      permissions.view,
      isOnlyLine,
      fmt,
      problemsByLine,
      costByLine,
      isCostLoading,
      isCostHidden,
      openProblemDocument,
      purchaseOrderId,
      removeItemMutation.mutateAsync,
      setControlsMutation.mutateAsync,
      controlsLocked,
      completionLocked,
    ],
  );

  const itemsTable = useDataTable({
    columns,
    query: itemsTableQuery,
    slug: binding.itemsTableSlug(purchaseOrderId),
    label: 'line item',
    enableRowSelection: false,
    enableSorting: true,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: binding.itemsTableKey(purchaseOrderId) }),
  });

  const addLineItemAction = !binding.receiveOnly && (
    <Button
      shortcut="n"
      size="sm"
      permission={permissions.edit}
      startAdornment={<Plus className="size-4" />}
      onClick={addItemDialog.open}
      disabled={areLinesLocked}
      disabledTip={lockedReason}
    >
      Add Line Item
    </Button>
  );

  return (
    <div className="flex flex-col gap-4">
      <DataTable
        table={itemsTable}
        mode="tab"
        permission={permissions.view}
        toolbarActions={{ actions: addLineItemAction }}
        emptyStateConfig={{
          icon: Boxes,
          title: 'No line items',
          description: areLinesLocked
            ? 'No line items found for this purchase order.'
            : 'No line items added yet. Use "Add Line Item" to get started.',
          action: addLineItemAction,
        }}
      />

      <Dialog
        handle={addItemDialog}
        className="max-w-3xl"
        icon={ClipboardList}
        title="Add Line Item"
        description="Add an inventory item to this purchase order."
        content={(close) => (
          <AddPurchaseOrderItemDialog
            binding={binding}
            purchaseOrder={purchaseOrder}
            onSuccess={close}
            onCancel={close}
          />
        )}
      />
    </div>
  );
};
