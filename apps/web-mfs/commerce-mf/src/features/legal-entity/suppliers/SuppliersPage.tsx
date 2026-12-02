import { useQueryClient } from '@tanstack/react-query';
import { LE_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import { type ColumnDef, DataTable, RowActions, StringCell, useDataTable } from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { SelectFilter } from '@vritti/quantum-ui/Select';
import { StatusSwitch } from '@vritti/quantum-ui/StatusSwitch';
import { buildSlug } from '@vritti/quantum-ui/slug';
import { ValueFilter } from '@vritti/quantum-ui/ValueFilter';
import { Eye, Plus, Truck } from 'lucide-react';
import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  SUPPLIERS_TABLE_KEY,
  useSetSupplierLegalEntityActive,
  useSetSupplierLegalEntityPostingBlocked,
  useSupplierLegalEntitiesTable,
} from '@/hooks/legal-entity/suppliers';
import { SUPPLIER_PAYMENT_METHOD_LABELS, type SupplierLegalEntity } from '@/schemas/supplier-legal-entities';
import { PaymentTermFilter } from '@/selectors/payment-term';
import { PurchasingOrganizationFilter } from '@/selectors/purchasing-organization';
import { ExtendSupplierDialog } from './forms/ExtendSupplierDialog';

export const SuppliersPage = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const tableQuery = useSupplierLegalEntitiesTable();
  const extendDialog = useDialog();
  const setActiveMutation = useSetSupplierLegalEntityActive();
  const setPostingBlockedMutation = useSetSupplierLegalEntityPostingBlocked();

  const columns = useMemo<ColumnDef<SupplierLegalEntity>[]>(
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
        accessorKey: 'defaultPaymentTermName',
        header: 'Default Payment Term',
        cell: ({ row }) => <StringCell value={row.original.defaultPaymentTermName} />,
        enableSorting: false,
      },
      {
        accessorKey: 'defaultPaymentMethod',
        header: 'Payment Method',
        cell: ({ row }) => {
          const method = row.original.defaultPaymentMethod;
          return <StringCell value={method ? SUPPLIER_PAYMENT_METHOD_LABELS[method] : null} />;
        },
        enableSorting: false,
      },
      {
        id: 'purchasingOrganizations',
        header: 'Purchasing Orgs',
        enableSorting: false,
        cell: ({ row }) =>
          row.original.purchasingOrganizations.length === 0 ? (
            <span className="text-muted-foreground">—</span>
          ) : (
            <div className="flex flex-wrap gap-1">
              {row.original.purchasingOrganizations.map((purchasingOrg) => (
                <Badge key={purchasingOrg.id} variant="outline">
                  {purchasingOrg.name}
                </Badge>
              ))}
            </div>
          ),
      },
      {
        accessorKey: 'isActive',
        header: 'Status',
        cell: ({ row }) => (
          <StatusSwitch
            checked={row.original.isActive}
            permission={LE_SUPPLIERS.edit}
            isLoading={
              setActiveMutation.isPending && setActiveMutation.variables?.supplierId === row.original.supplierId
            }
            onCheckedChange={(isActive) => setActiveMutation.mutate({ supplierId: row.original.supplierId, isActive })}
            ariaLabel={`Mark ${row.original.partyName} active in this legal entity`}
          />
        ),
      },
      {
        accessorKey: 'supplierPurchasingBlocked',
        header: 'Purchasing',
        enableSorting: false,
        cell: ({ row }) => (
          <StatusSwitch
            tone="destructive"
            activeLabel="Blocked"
            inactiveLabel="Allowed"
            checked={row.original.supplierPurchasingBlocked}
            disabled
            disabledTip="Purchasing is blocked or allowed for the whole organization in Organization → Suppliers"
            onCheckedChange={() => undefined}
            ariaLabel={`Purchasing from ${row.original.partyName}, set for the whole organization`}
          />
        ),
      },
      {
        accessorKey: 'postingBlocked',
        header: 'Posting',
        enableSorting: false,
        cell: ({ row }) => (
          <StatusSwitch
            tone="destructive"
            activeLabel="Blocked"
            inactiveLabel="Allowed"
            checked={row.original.postingBlocked || row.original.supplierPostingBlocked}
            permission={LE_SUPPLIERS.postingBlock}
            disabled={row.original.supplierPostingBlocked}
            disabledTip="Posting is blocked for the whole organization; lift it in Organization → Suppliers"
            isLoading={
              setPostingBlockedMutation.isPending &&
              setPostingBlockedMutation.variables?.supplierId === row.original.supplierId
            }
            onCheckedChange={(postingBlocked) =>
              setPostingBlockedMutation.mutate({ supplierId: row.original.supplierId, postingBlocked })
            }
            ariaLabel={`Block posting ${row.original.partyName}'s invoices and payments in this legal entity`}
          />
        ),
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
                permission: LE_SUPPLIERS.view,
                onClick: () => navigate(buildSlug(row.original.partyName, row.original.supplierId)),
              },
            ]}
          />
        ),
        enableSorting: false,
        enableHiding: false,
      },
    ],
    [navigate, setActiveMutation, setPostingBlockedMutation],
  );

  const suppliersTable = useDataTable({
    columns,
    slug: 'commerce-le-supplier-records',
    label: 'supplier',
    query: tableQuery,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: SUPPLIERS_TABLE_KEY }),
  });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Suppliers"
        description="Suppliers extended to this legal entity: how their invoices without an order are paid, and their blocks here"
      />

      <DataTable
        table={suppliersTable}
        permission={LE_SUPPLIERS.view}
        searchConfig={{
          columns: [
            { id: 'partyName', label: 'Supplier' },
            { id: 'supplierCode', label: 'Code' },
          ],
          searchAll: true,
        }}
        filters={[
          <ValueFilter key="partyName" name="partyName" label="Supplier" fieldType="string" />,
          <PurchasingOrganizationFilter key="purchasingOrganizationId" multiple />,
          <SelectFilter
            key="isActive"
            name="isActive"
            label="Status"
            options={[
              { label: 'Active', value: 'true' },
              { label: 'Inactive', value: 'false' },
            ]}
          />,
          <PaymentTermFilter
            key="defaultPaymentTermId"
            name="defaultPaymentTermId"
            label="Default Payment Term"
            multiple
          />,
        ]}
        toolbarActions={{
          actions: (
            <Button size="sm" permission={LE_SUPPLIERS.add} onClick={extendDialog.open}>
              <Plus className="mr-2 size-4" />
              Extend Supplier
            </Button>
          ),
        }}
        emptyStateConfig={{
          icon: Truck,
          title: 'No suppliers in this legal entity',
          description: 'Extend an organization supplier to this legal entity before its invoices can be posted here.',
          action: (
            <Button permission={LE_SUPPLIERS.add} onClick={extendDialog.open}>
              <Plus className="mr-2 size-4" />
              Extend Supplier
            </Button>
          ),
        }}
      />

      <Dialog
        handle={extendDialog}
        icon={Truck}
        title="Extend Supplier"
        description="Make an organization supplier billable in this legal entity."
        content={(close) => <ExtendSupplierDialog onSuccess={close} onCancel={close} />}
      />
    </div>
  );
};
