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
import {
  PO_SUPPLIERS_TABLE_KEY,
  useSetSupplierPurchasingOrgActive,
  useSetSupplierPurchasingOrgBlocked,
  useSupplierPurchasingOrgsTable,
} from '@/hooks/purchasing-org/suppliers';
import type { SupplierPurchasingOrg } from '@/schemas/supplier-purchasing-orgs';
import { PaymentTermFilter } from '@/selectors/payment-term';
import { ExtendSupplierForm } from './forms/BuyingTermsForm';

export const SuppliersPage = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const tableQuery = useSupplierPurchasingOrgsTable();
  const extendDialog = useDialog();
  const setActiveMutation = useSetSupplierPurchasingOrgActive();
  const setBlockedMutation = useSetSupplierPurchasingOrgBlocked();

  const columns = useMemo<ColumnDef<SupplierPurchasingOrg>[]>(
    () => [
      {
        accessorKey: 'partyName',
        header: 'Supplier',
        enableSorting: true,
        cell: ({ row }) => (
          <div className="flex flex-col items-center gap-0.5">
            <StringCell value={row.original.partyName} />
            <StringCell value={row.original.supplierCode} mono className="text-xs text-muted-foreground" />
          </div>
        ),
      },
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
        accessorKey: 'isActive',
        header: 'Status',
        cell: ({ row }) => (
          <StatusSwitch
            checked={row.original.isActive}
            permission={PO_SUPPLIERS.edit}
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
            checked={row.original.purchasingBlocked || row.original.supplierPurchasingBlocked}
            permission={PO_SUPPLIERS.purchasingBlock}
            disabled={row.original.supplierPurchasingBlocked}
            disabledTip="Purchasing is blocked for the whole organization; lift it in Organization → Suppliers"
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
                onClick: () => navigate(`${buildSlug(row.original.partyName, row.original.supplierId)}/overview`),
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
      size="sm"
      permission={PO_SUPPLIERS.add}
      startAdornment={<Plus className="size-4" />}
      onClick={extendDialog.open}
    >
      Extend Supplier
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
        filters={[
          <SelectFilter
            key="isActive"
            name="isActive"
            label="Status"
            options={[
              { label: 'Active', value: 'true' },
              { label: 'Inactive', value: 'false' },
            ]}
          />,
          <PaymentTermFilter key="paymentTermId" name="paymentTermId" label="Payment Term" multiple />,
        ]}
        toolbarActions={{ actions: extendButton }}
        emptyStateConfig={{
          icon: Truck,
          title: 'No suppliers yet',
          description: 'Extend an organization supplier to this purchasing organization with its buying terms.',
          action: extendButton,
        }}
      />
      <Dialog
        handle={extendDialog}
        icon={Truck}
        title="Extend Supplier"
        description="Set the terms this purchasing organization buys from the supplier on."
        className="max-w-3xl"
        content={(close) => <ExtendSupplierForm onSuccess={close} onCancel={close} />}
      />
    </div>
  );
};
