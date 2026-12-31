import { useQueryClient } from '@tanstack/react-query';
import { PO_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { Button } from '@vritti/quantum-ui/Button';
import { type ColumnDef, DataTable, RowActions, StringCell, useDataTable } from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { SelectFilter } from '@vritti/quantum-ui/Select';
import { StatusSwitch } from '@vritti/quantum-ui/StatusSwitch';
import { buildSlug } from '@vritti/quantum-ui/slug';
import { Eye, Plus, Truck } from 'lucide-react';
import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { InternalSupplierBadge } from '@/components/suppliers/InternalSupplierBadge';
import {
  PO_SUPPLIERS_TABLE_KEY,
  useSetSupplierPoEnrollmentActive,
  useSetSupplierPoEnrollmentBlocked,
  useSupplierPoEnrollmentsTable,
} from '@/hooks/purchasing-org/suppliers';
import {
  PURCHASE_CONFIRMATION_LABELS,
  PURCHASE_CONFIRMATION_OPTIONS,
  PURCHASE_INVOICING_LABELS,
  PURCHASE_INVOICING_OPTIONS,
  PURCHASE_ORDERING_LABELS,
  PURCHASE_ORDERING_OPTIONS,
} from '@/schemas/purchase-controls';
import type { SupplierPoEnrollment } from '@/schemas/supplier-po-enrollments';
import { SUPPLIER_KIND_OPTIONS } from '@/schemas/suppliers';
import { PaymentTermFilter } from '@/selectors/payment-term';
import { EnrollSupplierForm } from './forms/BuyingTermsForm';

export const SuppliersPage = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const tableQuery = useSupplierPoEnrollmentsTable();
  const extendDialog = useDialog();
  const setActiveMutation = useSetSupplierPoEnrollmentActive();
  const setBlockedMutation = useSetSupplierPoEnrollmentBlocked();

  const columns = useMemo<ColumnDef<SupplierPoEnrollment>[]>(
    () => [
      {
        accessorKey: 'partyName',
        header: 'Supplier',
        enableSorting: true,
        cell: ({ row }) => (
          <div className="flex flex-col items-center gap-0.5">
            <div className="flex flex-wrap items-center justify-center gap-2">
              <StringCell value={row.original.partyName} />
              {row.original.supplyingSite && <InternalSupplierBadge site={row.original.supplyingSite} />}
            </div>
            <StringCell value={row.original.supplierCode} mono className="text-xs text-muted-foreground" />
          </div>
        ),
      },
      {
        id: 'defaults',
        header: 'Defaults',
        columns: [
          {
            accessorKey: 'currencyCode',
            header: 'Currency',
            enableSorting: false,
            cell: ({ row }) => <StringCell value={row.original.currencyCodes.join(', ')} mono />,
          },
          {
            accessorKey: 'paymentTermName',
            header: 'Payment Term',
            enableSorting: false,
            cell: ({ row }) => <StringCell value={row.original.paymentTermName} />,
          },
          {
            accessorKey: 'ordering',
            header: 'Ordering',
            enableSorting: false,
            cell: ({ row }) =>
              row.original.supplyingSite ? '—' : <StringCell value={PURCHASE_ORDERING_LABELS[row.original.ordering]} />,
          },
          {
            accessorKey: 'confirmation',
            header: 'Sent before the Goods',
            enableSorting: false,
            cell: ({ row }) =>
              row.original.supplyingSite ? (
                '—'
              ) : (
                <StringCell value={PURCHASE_CONFIRMATION_LABELS[row.original.confirmation]} />
              ),
          },
          {
            accessorKey: 'invoicing',
            header: 'Invoicing',
            enableSorting: false,
            cell: ({ row }) =>
              row.original.supplyingSite ? (
                '—'
              ) : (
                <StringCell value={PURCHASE_INVOICING_LABELS[row.original.invoicing]} />
              ),
          },
        ],
      },
      {
        accessorKey: 'isActive',
        header: 'Status',
        enableSorting: false,
        cell: ({ row }) => (
          <StatusSwitch
            checked={row.original.isActive}
            permission={PO_SUPPLIERS.toggle}
            disabled={!row.original.isSupplierActive}
            disabledTip="Supplier inactive at organization level"
            isLoading={
              setActiveMutation.isPending && setActiveMutation.variables?.supplierId === row.original.supplierId
            }
            onCheckedChange={(isActive) => setActiveMutation.mutate({ supplierId: row.original.supplierId, isActive })}
            ariaLabel={`Mark ${row.original.partyName} active in this purchasing organization`}
          />
        ),
      },
      {
        accessorKey: 'purchasingBlocked',
        header: 'Purchasing',
        enableSorting: false,
        cell: ({ row }) => (
          <StatusSwitch
            tone="destructive"
            activeLabel="Blocked"
            inactiveLabel="Allowed"
            checked={row.original.purchasingBlocked}
            permission={PO_SUPPLIERS.purchasingBlock}
            disabled={row.original.supplierPurchasingBlocked}
            disabledTip="Purchasing is blocked in organisation level"
            isLoading={
              setBlockedMutation.isPending && setBlockedMutation.variables?.supplierId === row.original.supplierId
            }
            onCheckedChange={(purchasingBlocked) =>
              setBlockedMutation.mutate({ supplierId: row.original.supplierId, purchasingBlocked })
            }
            ariaLabel={`Block purchasing from ${row.original.partyName} in this purchasing organization`}
          />
        ),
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
                permission: PO_SUPPLIERS.view,
                onClick: () => navigate(buildSlug(row.original.partyName, row.original.supplierId)),
              },
            ]}
          />
        ),
      },
    ],
    [navigate, setActiveMutation, setBlockedMutation],
  );

  const suppliersTable = useDataTable({
    columns,
    slug: 'commerce-po-suppliers',
    label: 'supplier',
    query: tableQuery,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: PO_SUPPLIERS_TABLE_KEY }),
  });

  const extendButton = (
    <Button
      shortcut="n"
      size="sm"
      permission={PO_SUPPLIERS.add}
      startAdornment={<Plus className="size-4" />}
      onClick={extendDialog.open}
    >
      Enroll Supplier
    </Button>
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Suppliers"
        description="Suppliers this purchasing organization buys from, with their buying terms and site overrides"
      />
      <DataTable
        table={suppliersTable}
        permission={PO_SUPPLIERS.view}
        searchConfig={{
          columns: [
            { id: 'partyName', label: 'Supplier' },
            { id: 'supplierCode', label: 'Code' },
          ],
          searchAll: true,
        }}
        contextBar={
          <SelectFilter
            name="isActive"
            label="Status"
            options={[
              { label: 'Active', value: 'true' },
              { label: 'Inactive', value: 'false' },
            ]}
            placeholder="All"
            mode="context"
          />
        }
        filters={[
          <SelectFilter key="kind" name="kind" label="Kind" options={SUPPLIER_KIND_OPTIONS} />,
          <PaymentTermFilter key="paymentTermId" name="paymentTermId" label="Payment Term" multiple />,
          <SelectFilter key="ordering" name="ordering" label="Ordering" options={PURCHASE_ORDERING_OPTIONS} />,
          <SelectFilter
            key="confirmation"
            name="confirmation"
            label="Sent before the Goods"
            options={PURCHASE_CONFIRMATION_OPTIONS}
          />,
          <SelectFilter key="invoicing" name="invoicing" label="Invoicing" options={PURCHASE_INVOICING_OPTIONS} />,
        ]}
        toolbarActions={{ actions: extendButton }}
        emptyStateConfig={{
          icon: Truck,
          title: 'No suppliers yet',
          description: 'Enroll an organization supplier in this purchasing organization with its buying terms.',
          action: extendButton,
        }}
      />
      <Dialog
        handle={extendDialog}
        icon={Truck}
        title="Enroll Supplier"
        description="Set the terms this purchasing organization buys from the supplier on."
        className="max-w-3xl"
        content={(close) => <EnrollSupplierForm onSuccess={close} onCancel={close} />}
      />
    </div>
  );
};
