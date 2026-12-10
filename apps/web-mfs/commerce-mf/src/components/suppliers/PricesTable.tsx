import { useQueryClient } from '@tanstack/react-query';
import type { CurrencyCode } from '@vritti/quantum-ui/currency';
import { type ColumnDef, DataTable, RowActions, useDataTable } from '@vritti/quantum-ui/DataTable';
import { DateFilter } from '@vritti/quantum-ui/DateFilter';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import { SelectFilter } from '@vritti/quantum-ui/Select';
import { isoTodayDate, workspaceTimeZone } from '@vritti/quantum-ui/timezone';
import { CalendarClock, Pencil, Trash2 } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import {
  PRICE_APPLIES_TO_LABELS,
  PRICE_SOURCE_LABELS,
  PRICE_VALIDITY_LABELS,
  type SupplierPriceRow,
} from '@/schemas/suppliers';
import { SiteFilter } from '@/selectors/site';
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

const VALIDITY_OPTIONS = Object.entries(PRICE_VALIDITY_LABELS).map(([value, label]) => ({ label, value }));
const SOURCE_OPTIONS = Object.entries(PRICE_SOURCE_LABELS).map(([value, label]) => ({ label, value }));
const APPLIES_TO_OPTIONS = Object.entries(PRICE_APPLIES_TO_LABELS).map(([value, label]) => ({ label, value }));

const ITEM_COLUMN: ColumnDef<SupplierPriceRow> = {
  accessorKey: 'inventoryItemName',
  header: 'Item',
  size: 220,
  meta: { grow: true, label: 'Item' },
  cell: ({ row }) => (
    <div className="flex flex-col">
      <span className="font-medium">{row.original.inventoryItemName}</span>
      <span className="text-xs text-muted-foreground">{row.original.uomSymbol}</span>
    </div>
  ),
};

// The prices of the supplier's items in the purchasing organization, newest first; the context bar narrows them to the
// chosen items, to what the chosen sites pay and to those in force on a day, and the filters by validity, source and whom they
// apply to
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
      contextBar={
        <>
          <SupplierItemFilter
            name="supplierItemIds"
            label="Items"
            placeholder="All items"
            mode="context"
            multiple
            supplierId={supplierId}
          />
          <SiteFilter name="sites" label="Sites" placeholder="All sites" mode="context" multiple />
          <DateFilter name="validOn" label="Valid on" mode="context" />
        </>
      }
      filters={[
        <SelectFilter key="validity" name="validity" label="Validity" multiple options={VALIDITY_OPTIONS} />,
        <SelectFilter key="source" name="source" label="Source" multiple options={SOURCE_OPTIONS} />,
        <SelectFilter key="appliesTo" name="appliesTo" label="Applies to" multiple options={APPLIES_TO_OPTIONS} />,
      ]}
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
          disabled: locked || isPriceInForce(price, today),
          disabledTip: locked ? lockedTip : 'Already in force — set an end date instead',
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
