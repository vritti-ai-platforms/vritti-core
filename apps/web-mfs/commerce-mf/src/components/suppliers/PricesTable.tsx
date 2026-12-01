import { useQueryClient } from '@tanstack/react-query';
import type { CurrencyCode } from '@vritti/quantum-ui/currency';
import { type ColumnDef, DataTable, RowActions, useDataTable } from '@vritti/quantum-ui/DataTable';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import { isoTodayDate, workspaceTimeZone } from '@vritti/quantum-ui/timezone';
import { CalendarClock, Pencil, Trash2 } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import type { SupplierItemPriceRow } from '@/schemas/suppliers';
import { isPriceInForce } from '@/utils/supplierPrice';
import type { SupplierItemPricesBinding } from './bindings';
import { EditPriceDialog } from './forms/EditPriceDialog';
import { supplierPriceColumns } from './priceColumns';
import type { UseDeletePrice, UseUpdatePrice } from './types';

interface PricesTableProps {
  prices: SupplierItemPricesBinding;
  supplierId: string;
  itemId: string;
  inventoryItemId: string;
  uomId: string;
  currencyCodes: CurrencyCode[];
  addAction?: React.ReactNode;
}

// A supplier item's price timeline in the purchasing organization, newest first
export const PricesTable: React.FC<PricesTableProps> = (props) => {
  const { prices, supplierId, itemId, addAction } = props;
  const queryClient = useQueryClient();
  const pricesTableQuery = prices.usePricesTable(supplierId, itemId);
  const showMrp = usePermission(prices.permissions.mrp.view).available;
  const { useUpdatePrice, useDeletePrice } = prices;

  const actionsColumn = useUpdatePrice && useDeletePrice ? { useUpdatePrice, useDeletePrice } : undefined;
  const columns = useMemo<ColumnDef<SupplierItemPriceRow>[]>(() => [...supplierPriceColumns({ showMrp })], [showMrp]);

  const pricesTable = useDataTable({
    columns: actionsColumn ? [...columns, priceActionsColumn(props, actionsColumn)] : columns,
    query: pricesTableQuery,
    slug: prices.tableSlug(supplierId, itemId),
    label: 'price record',
    enableRowSelection: false,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: prices.tableKey(supplierId, itemId) }),
  });

  return (
    <DataTable
      table={pricesTable}
      mode="tab"
      permission={prices.permissions.view}
      toolbarActions={addAction ? { actions: addAction } : undefined}
      emptyStateConfig={{
        icon: CalendarClock,
        title: 'No prices',
        description: addAction
          ? "Add a price to start this item's validity-dated timeline."
          : 'The purchasing organization has not priced this item here yet.',
        action: addAction,
      }}
    />
  );
};

// Edit and delete on each price the workspace writes; a quotation's prices change only through the quotation
function priceActionsColumn(
  { prices, supplierId, itemId, inventoryItemId, uomId, currencyCodes }: PricesTableProps,
  hooks: { useUpdatePrice: UseUpdatePrice; useDeletePrice: UseDeletePrice },
): ColumnDef<SupplierItemPriceRow> {
  return {
    id: 'actions',
    header: '',
    enableSorting: false,
    enableHiding: false,
    cell: ({ row }) => (
      <PriceRowActions
        hooks={hooks}
        prices={prices}
        supplierId={supplierId}
        itemId={itemId}
        inventoryItemId={inventoryItemId}
        uomId={uomId}
        currencyCodes={currencyCodes}
        price={row.original}
      />
    ),
  };
}

interface PriceRowActionsProps {
  hooks: { useUpdatePrice: UseUpdatePrice; useDeletePrice: UseDeletePrice };
  prices: SupplierItemPricesBinding;
  supplierId: string;
  itemId: string;
  inventoryItemId: string;
  uomId: string;
  currencyCodes: CurrencyCode[];
  price: SupplierItemPriceRow;
}

const PriceRowActions: React.FC<PriceRowActionsProps> = ({ hooks, prices, price, ...rest }) => {
  const deleteMutation = hooks.useDeletePrice(rest.supplierId, rest.itemId);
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
                {...rest}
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
