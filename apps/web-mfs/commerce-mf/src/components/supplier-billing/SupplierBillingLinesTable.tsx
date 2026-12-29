import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import {
  type ColumnDef,
  CurrencyCell,
  DataTable,
  DateCell,
  NumberCell,
  RowActions,
  StringCell,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { IssuesIndicator } from '@vritti/quantum-ui/IssuesIndicator';
import { Hourglass, Landmark, ListPlus, PackageMinus, Pencil, Plus, Ship, Trash2, Truck } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import { UnitPriceText } from '@/components/prices/UnitPriceText';
import {
  editBlockedTip,
  SUPPLIER_BILLING_LINE_TYPE_LABELS,
  type SupplierBillingDetail,
  type SupplierBillingLine,
  supplierBillingLineLabel,
} from '@/schemas/supplier-billing';
import type { SupplierBillingBinding } from './bindings';
import { SupplierBillingChargeLineDialog } from './forms/SupplierBillingChargeLineDialog';
import { SupplierBillingDeliveryCostLineDialog } from './forms/SupplierBillingDeliveryCostLineDialog';
import { SupplierBillingImportLineDialog } from './forms/SupplierBillingImportLineDialog';
import { SupplierBillingItemLineDialog } from './forms/SupplierBillingItemLineDialog';
import { invoiceLineMrp } from './lineMrp';
import { supplierBillingLineIssues } from './SupplierBillingHoldBadges';

interface SupplierBillingLinesTableProps {
  binding: SupplierBillingBinding;
  invoice: SupplierBillingDetail;
}

// An invoice's lines: received batches it covers, with the receipt's batch, expiry and MRP, what it bills that did not
// come — kept waiting for the goods or taken off what is owed — and landed charges; each with its amounts and holds
export const SupplierBillingLinesTable: React.FC<SupplierBillingLinesTableProps> = ({ binding, invoice }) => {
  const addItemDialog = useDialog();
  const addChargeDialog = useDialog();
  const addDeliveryCostDialog = useDialog();
  const addImportDialog = useDialog();
  const removeMutation = binding.useRemoveLine();
  const refuseMutation = binding.useRefuseLine();
  const isPosted = invoice.status === 'POSTED';

  const columns = useMemo<ColumnDef<SupplierBillingLine>[]>(
    () => [
      {
        accessorKey: 'lineType',
        header: 'Type',
        cell: ({ row }) => SUPPLIER_BILLING_LINE_TYPE_LABELS[row.original.lineType],
      },
      {
        id: 'name',
        header: 'Item / Charge',
        meta: { grow: true },
        cell: ({ row }) => (
          <span className="flex flex-col">
            <span>{supplierBillingLineLabel(row.original)}</span>
            {row.original.description && (
              <span className="text-xs text-muted-foreground">{row.original.description}</span>
            )}
          </span>
        ),
      },
      {
        id: 'receipt',
        header: 'Receipt',
        cell: ({ row }) => (
          <span className="flex flex-col">
            {row.original.isRefused ? (
              <Badge variant="secondary">Refused, not received</Badge>
            ) : row.original.isAwaitingGoods ? (
              <Badge variant="warning">Not received yet</Badge>
            ) : (
              <StringCell value={row.original.grNumber} mono />
            )}
            {row.original.poNumber && (
              <span className="text-xs text-muted-foreground">
                <StringCell value={row.original.poNumber} mono />
              </span>
            )}
          </span>
        ),
      },
      {
        accessorKey: 'lotNumber',
        header: 'Batch',
        cell: ({ row }) => <StringCell value={row.original.lotNumber} mono />,
      },
      { accessorKey: 'expiryDate', header: 'Expiry', cell: ({ row }) => <DateCell value={row.original.expiryDate} /> },
      { accessorKey: 'mrp', header: 'MRP', cell: ({ row }) => <CurrencyCell value={invoiceLineMrp(row.original)} /> },
      {
        accessorKey: 'uomSymbol',
        header: 'Unit',
        cell: ({ row }) => (
          <StringCell
            value={row.original.lineType === 'DELIVERY_COST' ? row.original.primaryUomSymbol : row.original.uomSymbol}
          />
        ),
      },
      {
        accessorKey: 'invoicedQty',
        header: 'Invoiced',
        cell: ({ row }) => (
          <NumberCell
            value={
              row.original.lineType === 'DELIVERY_COST' ? row.original.invoicedPrimaryQty : row.original.invoicedQty
            }
          />
        ),
      },
      { accessorKey: 'freeQty', header: 'Free', cell: ({ row }) => <NumberCell value={row.original.freeQty} /> },
      {
        accessorKey: 'unitPrice',
        header: 'Unit Price',
        cell: ({ row }) => (
          <UnitPriceText unitPrice={row.original.unitPrice} contentPrice={row.original.contentPrice} />
        ),
      },
      {
        accessorKey: 'discountAmount',
        header: 'Discount',
        cell: ({ row }) => <CurrencyCell value={row.original.discountAmount} />,
      },
      { accessorKey: 'taxAmount', header: 'Tax', cell: ({ row }) => <CurrencyCell value={row.original.taxAmount} /> },
      {
        accessorKey: 'lineTotal',
        header: 'Line Total',
        cell: ({ row }) => <CurrencyCell value={row.original.lineTotal} />,
      },
      ...(isPosted
        ? [
            {
              accessorKey: 'varianceAmount',
              header: 'Variance',
              cell: ({ row }) => <CurrencyCell value={row.original.varianceAmount} />,
            } satisfies ColumnDef<SupplierBillingLine>,
          ]
        : []),
      {
        id: 'holds',
        header: 'Holds',
        cell: ({ row }) => <IssuesIndicator issues={supplierBillingLineIssues(row.original.holds)} whenEmpty="dash" />,
      },
      {
        id: 'actions',
        header: '',
        enableHiding: false,
        cell: ({ row }) => {
          const line = row.original;
          const isCharge = line.lineType === 'CHARGE';
          const isDeliveryCost = line.lineType === 'DELIVERY_COST';
          const isImport = line.lineType === 'IMPORT_COST' || line.lineType === 'DUTY_REIMBURSEMENT';
          return (
            <RowActions
              actions={[
                {
                  id: 'edit',
                  icon: Pencil,
                  label: 'Edit',
                  permission: binding.permissions.edit,
                  disabled: !invoice.canEdit,
                  disabledTip: editBlockedTip(invoice),
                  dialog: {
                    title: isCharge
                      ? 'Edit Charge'
                      : isDeliveryCost
                        ? 'Edit Delivery Cost'
                        : isImport
                          ? 'Edit Import Cost'
                          : 'Edit Line',
                    className: 'max-w-2xl',
                    description: `Change what the invoice covers for ${supplierBillingLineLabel(line)}.`,
                    content: (close) =>
                      isDeliveryCost ? (
                        <SupplierBillingDeliveryCostLineDialog
                          binding={binding}
                          invoice={invoice}
                          line={line}
                          onSuccess={close}
                          onCancel={close}
                        />
                      ) : isImport ? (
                        <SupplierBillingImportLineDialog
                          binding={binding}
                          invoice={invoice}
                          line={line}
                          onSuccess={close}
                          onCancel={close}
                        />
                      ) : isCharge ? (
                        <SupplierBillingChargeLineDialog
                          binding={binding}
                          invoice={invoice}
                          line={line}
                          onSuccess={close}
                          onCancel={close}
                        />
                      ) : (
                        <SupplierBillingItemLineDialog
                          binding={binding}
                          invoice={invoice}
                          line={line}
                          onSuccess={close}
                          onCancel={close}
                        />
                      ),
                  },
                },
                {
                  id: 'refuse',
                  icon: line.isRefused ? Hourglass : PackageMinus,
                  label: line.isRefused ? 'Wait for the Goods' : 'Reduce to Received',
                  hidden: !line.isAwaitingGoods,
                  permission: binding.permissions.edit,
                  disabled: !invoice.canEdit,
                  disabledTip: editBlockedTip(invoice),
                  confirm: line.isRefused
                    ? {
                        title: `Wait for ${supplierBillingLineLabel(line)}?`,
                        description: 'Payment of the invoice is held until the goods come or you reduce it again.',
                        confirmLabel: 'Wait for the Goods',
                      }
                    : {
                        title: `Take ${supplierBillingLineLabel(line)} off what is owed?`,
                        description:
                          'The invoice keeps its printed total. Once posted, a credit note takes off what was billed and not received.',
                        confirmLabel: 'Reduce to Received',
                      },
                  onClick: () => refuseMutation.mutateAsync({ invoice, lineId: line.id, isRefused: !line.isRefused }),
                },
                {
                  id: 'remove',
                  icon: Trash2,
                  label: 'Remove',
                  variant: 'destructive',
                  permission: binding.permissions.edit,
                  disabled: !invoice.canEdit,
                  disabledTip: editBlockedTip(invoice),
                  confirm: {
                    title: `Remove "${supplierBillingLineLabel(line)}"?`,
                    description: isPosted
                      ? 'The line is removed from the posted invoice: the stock it invoiced goes back to its provisional cost and its order is open to invoice again.'
                      : 'The line is removed from the invoice.',
                    confirmLabel: 'Remove',
                    variant: 'destructive',
                  },
                  onClick: () => removeMutation.mutateAsync({ invoice, lineId: line.id }),
                },
              ]}
            />
          );
        },
      },
    ],
    [binding, invoice, isPosted, removeMutation.mutateAsync, refuseMutation.mutateAsync],
  );

  const linesTable = useDataTable({
    columns,
    query: { data: { result: invoice.lines, count: invoice.lines.length } },
    slug: 'commerce-supplier-billing-lines',
    label: 'line',
    enableRowSelection: false,
    enableSorting: false,
  });

  const addActions = (
    <div className="flex items-center gap-2">
      <Button
        size="sm"
        variant="outline"
        permission={binding.permissions.edit}
        startAdornment={<Truck className="size-4" />}
        onClick={addChargeDialog.open}
        disabled={!invoice.canEdit}
        disabledTip={editBlockedTip(invoice)}
      >
        Add Charge
      </Button>
      <Button
        size="sm"
        variant="outline"
        permission={binding.permissions.edit}
        startAdornment={<Ship className="size-4" />}
        onClick={addDeliveryCostDialog.open}
        disabled={!invoice.canEdit}
        disabledTip={editBlockedTip(invoice)}
      >
        Add Delivery Cost
      </Button>
      <Button
        size="sm"
        variant="outline"
        permission={binding.permissions.edit}
        startAdornment={<Landmark className="size-4" />}
        onClick={addImportDialog.open}
        disabled={!invoice.canEdit}
        disabledTip={editBlockedTip(invoice)}
      >
        Add Import Cost
      </Button>
      <Button
        shortcut="n"
        size="sm"
        permission={binding.permissions.edit}
        startAdornment={<Plus className="size-4" />}
        onClick={addItemDialog.open}
        disabled={!invoice.canEdit}
        disabledTip={editBlockedTip(invoice)}
      >
        Add Line
      </Button>
    </div>
  );

  return (
    <>
      <DataTable
        table={linesTable}
        mode="tab"
        permission={binding.permissions.view}
        toolbarActions={{ actions: addActions }}
        emptyStateConfig={{
          icon: ListPlus,
          title: 'No lines yet',
          description: 'Add a line for each received batch the supplier invoiced, and a charge for freight or duty.',
          action: addActions,
        }}
      />
      <Dialog
        handle={addItemDialog}
        icon={ListPlus}
        title="Add Line"
        className="max-w-2xl"
        description={`Enter what ${invoice.supplierName}'s invoice says, even when it bills more than came.`}
        content={(close) => (
          <SupplierBillingItemLineDialog binding={binding} invoice={invoice} onSuccess={close} onCancel={close} />
        )}
      />
      <Dialog
        handle={addChargeDialog}
        icon={Truck}
        title="Add Charge"
        className="max-w-2xl"
        description="A landed cost on the invoice, spread over the stock its lines cover when it is posted."
        content={(close) => (
          <SupplierBillingChargeLineDialog binding={binding} invoice={invoice} onSuccess={close} onCancel={close} />
        )}
      />
      <Dialog
        handle={addDeliveryCostDialog}
        icon={Ship}
        title="Add Delivery Cost"
        className="max-w-2xl"
        description={`Freight, insurance or customs a purchase order planned, received and owed to ${invoice.supplierName}.`}
        content={(close) => (
          <SupplierBillingDeliveryCostLineDialog
            binding={binding}
            invoice={invoice}
            onSuccess={close}
            onCancel={close}
          />
        )}
      />
      <Dialog
        handle={addImportDialog}
        icon={Landmark}
        title="Add Import Cost"
        className="max-w-2xl"
        description={`Freight, insurance or customs clearance of an import, or duty ${invoice.supplierName} paid customs for us.`}
        content={(close) => (
          <SupplierBillingImportLineDialog binding={binding} invoice={invoice} onSuccess={close} onCancel={close} />
        )}
      />
    </>
  );
};
