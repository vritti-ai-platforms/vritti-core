import { useQueryClient } from '@tanstack/react-query';
import type { CurrencyCode } from '@vritti/quantum-ui/currency';
import { type ColumnDef, DataTable, RowActions, useDataTable } from '@vritti/quantum-ui/DataTable';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import { isoTodayDate, workspaceTimeZone } from '@vritti/quantum-ui/timezone';
import { CalendarClock, Pencil, Trash2 } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import type { SupplierPriceRow } from '@/schemas/suppliers';
import { SupplierItemFilter } from '@/selectors/supplier-item';
import { isPriceInForce } from '@/utils/supplierPrice';
import type { SupplierItemPricesBinding } from './bindings';
import { EditPriceDialog } from './forms/EditPriceDialog';
import { supplierPriceColumns } from './priceColumns';
import type { UseDeletePrice, UseUpdatePrice } from './types';

interface PricesTableProps {
  prices: SupplierItemPricesBinding;
  supplierId: string;
  currencyCodes: CurrencyCode[];
  addAction?: React.ReactNode;
}

const ITEM_COLUMN: ColumnDef<SupplierPriceRow> = {
  accessorKey: 'inventoryItemName',
  header: 'Item',
  cell: ({ row }) => (
    <div className="flex flex-col">
      <span className="font-medium">{row.original.inventoryItemName}</span>
      <span className="text-xs text-muted-foreground">{row.original.uomSymbol}</span>
    </div>
  ),
};

// The prices of the supplier's items in the purchasing organization, newest first; the item filter in its context bar
// narrows them to one item
export const PricesTable: React.FC<PricesTableProps> = ({ prices, supplierId, currencyCodes, addAction }) => {
  const queryClient = useQueryClient();
  const pricesTableQuery = prices.usePricesTable(supplierId);
  const showMrp = usePermission(prices.permissions.mrp.view).available;
  const { useUpdatePrice, useDeletePrice } = prices;

  const columns = useMemo<ColumnDef<SupplierPriceRow>[]>(() => {
    const priceColumns = supplierPriceColumns<SupplierPriceRow>({ showMrp });
    const actions: ColumnDef<SupplierPriceRow>[] =
      useUpdatePrice && useDeletePrice
        ? [
            {
              id: 'actions',
              header: '',
              enableSorting: false,
              enableHiding: false,
              cell: ({ row }) => (
                <PriceRowActions
                  hooks={{ useUpdatePrice, useDeletePrice }}
                  prices={prices}
                  supplierId={supplierId}
                  currencyCodes={currencyCodes}
                  price={row.original}
                />
              ),
            },
          ]
        : [];
    return [ITEM_COLUMN, ...priceColumns, ...actions];
  }, [showMrp, useUpdatePrice, useDeletePrice, prices, supplierId, currencyCodes]);

  const pricesTable = useDataTable({
    columns,
    query: pricesTableQuery,
    slug: prices.tableSlug(supplierId),
    label: 'price record',
    enableRowSelection: false,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: prices.tableKey(supplierId) }),
  });

  return (
    <DataTable
      table={pricesTable}
      mode="tab"
      permission={prices.permissions.view}
      contextBar={<SupplierItemFilter mode="context" label="Item" placeholder="All items" supplierId={supplierId} />}
      searchConfig={{ columns: [{ id: 'inventoryItemName', label: 'Item' }], searchAll: true }}
      toolbarActions={addAction ? { actions: addAction } : undefined}
      emptyStateConfig={{
        icon: CalendarClock,
        title: 'No prices',
        description: addAction
          ? "Add a price for one of the supplier's items."
          : 'The purchasing organization has not priced these items yet.',
        action: addAction,
      }}
    />
  );
};

interface PriceRowActionsProps {
  hooks: { useUpdatePrice: UseUpdatePrice; useDeletePrice: UseDeletePrice };
  prices: SupplierItemPricesBinding;
  supplierId: string;
  currencyCodes: CurrencyCode[];
  price: SupplierPriceRow;
}

// Edit and delete on a price the workspace writes; a quotation's prices change only through the quotation
const PriceRowActions: React.FC<PriceRowActionsProps> = ({ hooks, prices, supplierId, currencyCodes, price }) => {
  const deleteMutation = hooks.useDeletePrice(supplierId, price.supplierItemId);
  const today = isoTodayDate(workspaceTimeZone());
  const locked = !!price.quotationId;
  const lockedTip = 'Posted by a quotation — change it through the quotation';

  return (
    <RowActions
      actions={[
        {
          id: 'edit',
          icon: Pencil,
          label: 'Edit',
          permission: prices.permissions.edit,
          disabled: locked,
          disabledTip: lockedTip,
          dialog: {
            title: 'Edit Price',
            description: isPriceInForce(price, today)
              ? 'Change the end date of this price.'
              : 'Update this scheduled price.',
            content: (close) => (
              <EditPriceDialog
                useUpdatePrice={hooks.useUpdatePrice}
                mrpPermission={prices.permissions.mrp.edit}
                supplierId={supplierId}
                itemId={price.supplierItemId}
                inventoryItemId={price.inventoryItemId}
                uomId={price.uomId}
                currencyCodes={currencyCodes}
                price={price}
                onSuccess={close}
                onCancel={close}
              />
            ),
          },
        },
        {
          id: 'delete',
          icon: Trash2,
          label: 'Delete',
          variant: 'destructive',
          permission: prices.permissions.delete,
          hidden: isPriceInForce(price, today),
          disabled: locked,
          disabledTip: lockedTip,
          confirm: {
            title: 'Delete scheduled price?',
            description: 'The previous price re-opens when the windows are contiguous.',
            confirmLabel: 'Delete',
            variant: 'destructive',
          },
          onClick: () => deleteMutation.mutate(price.id),
        },
      ]}
    />
  );
};
