import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@vritti/quantum-ui/Button';
import {
  type ColumnDef,
  DataTable,
  DateCell,
  RowActions,
  StringCell,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { SelectFilter } from '@vritti/quantum-ui/Select';
import { buildSlug } from '@vritti/quantum-ui/slug';
import { ClipboardList, Eye, Plus } from 'lucide-react';
import type React from 'react';
import { useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  type PurchaseOrderRow,
  purchaseOrderBillingStatusConfig,
  purchaseOrderReceiptStatusConfig,
  purchaseOrderStatusConfig,
} from '@/schemas/purchase-orders';
import { PurchasingGroupFilter } from '@/selectors/purchasing-group';
import { SiteFilter } from '@/selectors/site';
import type { PurchaseOrdersBinding } from './bindings';
import { CreatePurchaseOrderDialog } from './forms/CreatePurchaseOrderDialog';
import {
  PurchaseOrderBillingStatusBadge,
  PurchaseOrderReceiptStatusBadge,
  PurchaseOrderStatusBadge,
} from './PurchaseOrderStatusBadge';
import { PurchaseOrderTotalCell } from './PurchaseOrderTotalCell';

interface PurchaseOrdersTableProps {
  binding: PurchaseOrdersBinding;
}

const STATUS_OPTIONS = Object.entries(purchaseOrderStatusConfig).map(([value, { label }]) => ({ label, value }));
const RECEIPT_STATUS_OPTIONS = Object.entries(purchaseOrderReceiptStatusConfig).map(([value, { label }]) => ({
  label,
  value,
}));
const INVOICE_STATUS_OPTIONS = Object.entries(purchaseOrderBillingStatusConfig).map(([value, { label }]) => ({
  label,
  value,
}));

// Purchase orders, newest first; across the legal entity's sites they are narrowed by site and name it, and a row opens its order
export const PurchaseOrdersTable: React.FC<PurchaseOrdersTableProps> = ({ binding }) => {
  const { permissions, suppliers } = binding;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const createDialog = useDialog();
  const purchaseOrdersTableQuery = binding.useTable();

  const openPurchaseOrder = useCallback(
    (purchaseOrder: PurchaseOrderRow) => navigate(buildSlug(purchaseOrder.poNumber, purchaseOrder.id)),
    [navigate],
  );

  const columns = useMemo<ColumnDef<PurchaseOrderRow>[]>(
    () => [
      {
        accessorKey: 'poNumber',
        header: 'PO Number',
        cell: ({ row }) => <StringCell value={row.original.poNumber} mono />,
        enableSorting: true,
      },
      ...(binding.spansSites
        ? [
            {
              accessorKey: 'siteName',
              header: 'Site',
              cell: ({ row }) => <StringCell value={row.original.siteName} />,
              enableSorting: false,
            } satisfies ColumnDef<PurchaseOrderRow>,
          ]
        : []),
      {
        accessorKey: 'supplierName',
        header: 'Supplier',
        enableSorting: true,
      },
      {
        accessorKey: 'orderDate',
        header: 'Order Date',
        cell: ({ row }) => <DateCell value={row.original.orderDate} />,
        enableSorting: true,
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <PurchaseOrderStatusBadge status={row.original.status} />,
      },
      {
        accessorKey: 'receiptStatus',
        header: 'Receipt',
        cell: ({ row }) => <PurchaseOrderReceiptStatusBadge status={row.original.receiptStatus} />,
      },
      {
        accessorKey: 'invoiceStatus',
        header: 'Invoice',
        cell: ({ row }) => <PurchaseOrderBillingStatusBadge status={row.original.invoiceStatus} />,
      },
      {
        accessorKey: 'totalAmount',
        header: 'Total',
        cell: ({ row }) => <PurchaseOrderTotalCell purchaseOrder={row.original} />,
        enableSorting: false,
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => (
          <RowActions
            actions={[
              {
                id: 'view',
                icon: Eye,
                label: 'View',
                permission: permissions.view,
                onClick: () => openPurchaseOrder(row.original),
              },
            ]}
          />
        ),
        enableSorting: false,
        enableHiding: false,
      },
    ],
    [binding.spansSites, permissions.view, openPurchaseOrder],
  );

  const purchaseOrdersTable = useDataTable({
    columns,
    slug: binding.tableSlug,
    label: 'purchase order',
    query: purchaseOrdersTableQuery,
    enableRowSelection: false,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: binding.tableKey }),
  });

  const newPurchaseOrderAction = !binding.receiveOnly && (
    <Button
      shortcut="n"
      size="sm"
      permission={permissions.add}
      startAdornment={<Plus className="size-4" />}
      onClick={createDialog.open}
    >
      New Purchase Order
    </Button>
  );

  return (
    <>
      <DataTable
        table={purchaseOrdersTable}
        permission={permissions.view}
        contextBar={
          <>
            {binding.spansSites && (
              <SiteFilter key="sites" name="sites" label="Sites" placeholder="All sites" mode="context" multiple />
            )}
            <PurchasingGroupFilter key="purchasingGroupId" label="Group" placeholder="All" multiple mode="context" />
            <SelectFilter
              name="status"
              label="Status"
              multiple
              options={STATUS_OPTIONS}
              placeholder="All"
              mode="context"
            />
          </>
        }
        searchConfig={{
          columns: [
            { id: 'poNumber', label: 'PO Number' },
            { id: 'supplierName', label: 'Supplier' },
          ],
          searchAll: true,
        }}
        filters={[
          <SelectFilter
            key="receiptStatus"
            name="receiptStatus"
            label="Receipt"
            multiple
            options={RECEIPT_STATUS_OPTIONS}
          />,
          <SelectFilter
            key="invoiceStatus"
            name="invoiceStatus"
            label="Invoice"
            multiple
            options={INVOICE_STATUS_OPTIONS}
          />,
          <suppliers.Filter key="supplierId" />,
        ]}
        toolbarActions={{ actions: newPurchaseOrderAction }}
        emptyStateConfig={{
          icon: ClipboardList,
          title: 'No purchase orders',
          description: 'Create your first purchase order to start tracking procurement.',
          action: newPurchaseOrderAction,
        }}
      />

      <Dialog
        handle={createDialog}
        className="max-w-2xl"
        icon={ClipboardList}
        title="New Purchase Order"
        description="Create a purchase order for a supplier."
        content={(close) => <CreatePurchaseOrderDialog binding={binding} onSuccess={close} onCancel={close} />}
      />
    </>
  );
};
