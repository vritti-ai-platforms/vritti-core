import { useQueryClient } from '@tanstack/react-query';
import { useFeaturePaths } from '@vritti/platform-ui';
import {
  type ColumnDef,
  CurrencyCell,
  DataTable,
  type DataTableQuery,
  DateCell,
  NumberCell,
  RowActions,
  StringCell,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { SelectFilter } from '@vritti/quantum-ui/Select';
import { ValueFilter } from '@vritti/quantum-ui/ValueFilter';
import { Eye, ReceiptText } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  SUPPLIER_BILLING_DOCUMENT_TYPE_LABELS,
  SUPPLIER_BILLING_STATUS_LABELS,
  type SupplierBilling,
  supplierBillingPaymentStatusConfig,
} from '@/schemas/supplier-billing';
import { rateOfRatio } from '@/utils/exchangeRatio';
import type { SupplierBillingListBinding } from './bindings';
import { SupplierBillingOpenHoldCount } from './SupplierBillingHoldBadges';
import { SupplierBillingPaymentStatusBadge } from './SupplierBillingPaymentStatusBadge';
import { SupplierBillingStatusBadge } from './SupplierBillingStatusBadge';

interface SupplierBillingTableProps {
  binding: SupplierBillingListBinding;
  mode: 'page' | 'tab';
  query: DataTableQuery<SupplierBilling>;
  slug: string;
  queryKey: readonly unknown[];
  supplierId?: string;
  purchaseOrderId?: string;
  contextBar?: React.ReactNode;
  addAction: React.ReactNode;
  emptyDescription: string;
}

const DOCUMENT_TYPE_OPTIONS = Object.entries(SUPPLIER_BILLING_DOCUMENT_TYPE_LABELS).map(([value, label]) => ({
  label,
  value,
}));
const STATUS_OPTIONS = Object.entries(SUPPLIER_BILLING_STATUS_LABELS).map(([value, label]) => ({ label, value }));
const PAYMENT_STATUS_OPTIONS = Object.entries(supplierBillingPaymentStatusConfig).map(([value, { label }]) => ({
  label,
  value,
}));

// Supplier invoices, newest first, with the orders they cover, their payment and the holds blocking it; a list narrowed
// to a supplier drops that column, and an order's list drops its one site
export const SupplierBillingTable: React.FC<SupplierBillingTableProps> = ({
  binding,
  mode,
  query,
  slug,
  queryKey,
  supplierId,
  purchaseOrderId,
  contextBar,
  addAction,
  emptyDescription,
}) => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const featurePaths = useFeaturePaths();
  const showSupplier = !supplierId && !purchaseOrderId;
  const showSite = binding.spansSites && !purchaseOrderId;

  const columns = useMemo<ColumnDef<SupplierBilling>[]>(
    () => [
      {
        accessorKey: 'documentNumber',
        header: 'Number',
        cell: ({ row }) => <StringCell value={row.original.documentNumber} mono />,
      },
      {
        accessorKey: 'documentType',
        header: 'Type',
        cell: ({ row }) => SUPPLIER_BILLING_DOCUMENT_TYPE_LABELS[row.original.documentType],
      },
      {
        accessorKey: 'documentDate',
        header: 'Date',
        cell: ({ row }) => <DateCell value={row.original.documentDate} />,
      },
      ...(showSupplier
        ? [{ accessorKey: 'supplierName', header: 'Supplier' } satisfies ColumnDef<SupplierBilling>]
        : []),
      {
        accessorKey: 'poNumbers',
        header: 'Purchase Orders',
        enableSorting: false,
        cell: ({ row }) => (
          <StringCell value={row.original.poNumbers.length > 0 ? row.original.poNumbers.join(', ') : null} mono />
        ),
      },
      ...(showSite
        ? [
            {
              id: 'site',
              header: 'Site',
              enableSorting: false,
              cell: ({ row }) => <StringCell value={row.original.siteName} />,
            } satisfies ColumnDef<SupplierBilling>,
          ]
        : []),
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <SupplierBillingStatusBadge status={row.original.status} />,
      },
      {
        accessorKey: 'paymentStatus',
        header: 'Payment',
        cell: ({ row }) => <SupplierBillingPaymentStatusBadge status={row.original.paymentStatus} />,
      },
      {
        accessorKey: 'dueDate',
        header: 'Due',
        cell: ({ row }) => <DateCell value={row.original.dueDate} />,
      },
      {
        accessorKey: 'lineCount',
        header: 'Lines',
        enableSorting: false,
        cell: ({ row }) => <NumberCell value={row.original.lineCount} />,
      },
      {
        accessorKey: 'totalAmount',
        header: 'Total',
        enableSorting: false,
        cell: ({ row }) => (
          <CurrencyCell value={row.original.totalAmount} exchangeRate={rateOfRatio(row.original.exchangeRate)} />
        ),
      },
      {
        accessorKey: 'openHoldCount',
        header: 'Holds',
        cell: ({ row }) => <SupplierBillingOpenHoldCount count={row.original.openHoldCount} />,
      },
      {
        id: 'actions',
        header: '',
        enableSorting: false,
        enableHiding: false,
        cell: ({ row }) => (
          <RowActions
            actions={[
              {
                id: 'view',
                icon: Eye,
                label: 'View',
                permission: binding.permissions.view,
                hidden: !binding.invoicePath(featurePaths, row.original),
                onClick: () => {
                  const invoicePath = binding.invoicePath(featurePaths, row.original);
                  if (invoicePath) navigate(invoicePath);
                },
              },
            ]}
          />
        ),
      },
    ],
    [binding, navigate, featurePaths, showSupplier, showSite],
  );

  const supplierBillingTable = useDataTable({
    columns,
    query,
    slug,
    label: 'invoice',
    enableRowSelection: false,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey }),
  });

  return (
    <DataTable
      table={supplierBillingTable}
      mode={mode}
      permission={binding.permissions.view}
      searchConfig={{
        columns: [
          { id: 'documentNumber', label: 'Number' },
          ...(showSupplier ? [{ id: 'supplierName', label: 'Supplier' }] : []),
          { id: 'poNumbers', label: 'Purchase Order' },
        ],
        searchAll: true,
      }}
      filters={[
        <SelectFilter
          key="paymentStatus"
          name="paymentStatus"
          label="Payment"
          options={PAYMENT_STATUS_OPTIONS}
          multiple
        />,
        <ValueFilter key="openHoldCount" name="openHoldCount" label="Holds" fieldType="number" />,
      ]}
      contextBar={
        <>
          {contextBar}
          <SelectFilter
            name="documentType"
            label="Type"
            options={DOCUMENT_TYPE_OPTIONS}
            multiple
            placeholder="All"
            mode="context"
          />
          <SelectFilter
            name="status"
            label="Status"
            options={STATUS_OPTIONS}
            multiple
            placeholder="All"
            mode="context"
          />
        </>
      }
      toolbarActions={{ actions: addAction }}
      emptyStateConfig={{ icon: ReceiptText, title: 'No invoices', description: emptyDescription, action: addAction }}
    />
  );
};
