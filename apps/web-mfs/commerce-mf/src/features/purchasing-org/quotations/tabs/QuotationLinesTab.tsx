import { useQueryClient } from '@tanstack/react-query';
import { PO_QUOTATIONS } from '@vritti/commerce-permissions/quotations';
import { Button } from '@vritti/quantum-ui/Button';
import {
  type ColumnDef,
  CurrencyCell,
  DataTable,
  RowActions,
  StringCell,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog, useFormatters } from '@vritti/quantum-ui/hooks';
import { IssuesIndicator } from '@vritti/quantum-ui/IssuesIndicator';
import { ListPlus, Pencil, Plus, Trash2 } from 'lucide-react';
import { useMemo } from 'react';
import { UnitPriceText } from '@/components/prices/UnitPriceText';
import { quotationLineIssues } from '@/components/quotations/QuotationLineProblemBadges';
import { PO_QUOTATION_KEY, useRemoveQuotationItem } from '@/hooks/purchasing-org/quotations';
import { type QuotationDetail, type QuotationItemData, QuotationStatusValues } from '@/schemas/quotations';
import { QuotationItemForm } from '../forms/QuotationItemForm';

const LOCKED_TIP = 'Remove the posting to change lines';

// The quotation's lines: the item, its unit, the quoted price, MRP, scheme and what stops it posting; editable while a draft
export const QuotationLinesTab = ({ quotation }: { quotation: QuotationDetail }) => {
  const queryClient = useQueryClient();
  const fmt = useFormatters();
  const addDialog = useDialog();
  const removeMutation = useRemoveQuotationItem(quotation.id);
  const isLocked = quotation.status !== QuotationStatusValues.DRAFT;
  const { id: quotationId, currencyCode, canAddSupplierItems, canAddItemMrps } = quotation;

  const columns = useMemo<ColumnDef<QuotationItemData>[]>(
    () => [
      { accessorKey: 'inventoryItemName', header: 'Item' },
      {
        accessorKey: 'supplierItemCode',
        header: 'Supplier Code',
        cell: ({ row }) => <StringCell value={row.original.supplierItemCode} mono />,
      },
      { accessorKey: 'uomSymbol', header: 'Unit', cell: ({ row }) => <StringCell value={row.original.uomSymbol} /> },
      {
        accessorKey: 'unitPrice',
        header: 'Unit Price',
        cell: ({ row }) => (
          <UnitPriceText unitPrice={row.original.unitPrice} contentPrice={row.original.contentPrice} />
        ),
      },
      {
        accessorKey: 'mrp',
        header: 'MRP',
        cell: ({ row }) => <CurrencyCell value={row.original.mrp} />,
      },
      {
        id: 'scheme',
        header: 'Scheme',
        cell: ({ row }) =>
          row.original.schemeBuyQty != null && row.original.schemeFreeQty != null ? (
            <span className="font-mono">
              {fmt.number(row.original.schemeBuyQty).primary} + {fmt.number(row.original.schemeFreeQty).primary}
            </span>
          ) : (
            <StringCell value={null} />
          ),
      },
      {
        id: 'problems',
        header: 'Problems',
        cell: ({ row }) => <IssuesIndicator issues={quotationLineIssues(row.original.problems)} whenEmpty="dash" />,
      },
      {
        id: 'actions',
        header: '',
        enableHiding: false,
        cell: ({ row }) => (
          <RowActions
            actions={[
              {
                id: 'edit',
                icon: Pencil,
                label: 'Edit',
                permission: PO_QUOTATIONS.edit,
                disabled: isLocked,
                disabledTip: LOCKED_TIP,
                dialog: {
                  title: 'Edit Line',
                  className: 'max-w-2xl',
                  description: `Change what the supplier quoted for ${row.original.inventoryItemName}.`,
                  content: (close) => (
                    <QuotationItemForm
                      quotationId={quotationId}
                      currencyCode={currencyCode}
                      canAddSupplierItems={canAddSupplierItems}
                      canAddItemMrps={canAddItemMrps}
                      item={row.original}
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
                permission: PO_QUOTATIONS.edit,
                disabled: isLocked,
                disabledTip: LOCKED_TIP,
                confirm: {
                  title: `Remove "${row.original.inventoryItemName}"?`,
                  description: 'The line is removed from the quotation.',
                  confirmLabel: 'Remove',
                  variant: 'destructive',
                },
                onClick: () => removeMutation.mutateAsync(row.original.id),
              },
            ]}
          />
        ),
      },
    ],
    [fmt, isLocked, quotationId, currencyCode, canAddSupplierItems, canAddItemMrps, removeMutation.mutateAsync],
  );

  const quotationLinesTable = useDataTable({
    columns,
    query: { data: { result: quotation.items, count: quotation.items.length } },
    slug: 'commerce-po-quotation-lines',
    label: 'line',
    enableRowSelection: false,
    enableSorting: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: PO_QUOTATION_KEY(quotationId) }),
  });

  const addLineAction = (
    <Button
      shortcut="n"
      size="sm"
      permission={PO_QUOTATIONS.edit}
      startAdornment={<Plus className="size-4" />}
      onClick={addDialog.open}
      disabled={isLocked}
      disabledTip={LOCKED_TIP}
    >
      Add Line
    </Button>
  );

  return (
    <>
      <DataTable
        table={quotationLinesTable}
        mode="tab"
        permission={PO_QUOTATIONS.view}
        toolbarActions={{ actions: addLineAction }}
        emptyStateConfig={{
          icon: ListPlus,
          title: 'No lines yet',
          description: 'Add a line for each item the supplier quoted, with its price, MRP and scheme.',
          action: addLineAction,
        }}
      />
      <Dialog
        handle={addDialog}
        icon={ListPlus}
        title="Add Line"
        className="max-w-2xl"
        description="Add an item the supplier quoted a price for."
        content={(close) => (
          <QuotationItemForm
            quotationId={quotationId}
            currencyCode={currencyCode}
            canAddSupplierItems={canAddSupplierItems}
            canAddItemMrps={canAddItemMrps}
            onSuccess={close}
            onCancel={close}
          />
        )}
      />
    </>
  );
};
