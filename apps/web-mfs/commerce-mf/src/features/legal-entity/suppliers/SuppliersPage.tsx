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
import { InternalSupplierBadge } from '@/components/suppliers/InternalSupplierBadge';
import {
  SUPPLIERS_TABLE_KEY,
  useSetSupplierLeEnrollmentActive,
  useSetSupplierLeEnrollmentPostingBlocked,
  useSupplierLeEnrollmentsTable,
} from '@/hooks/legal-entity/suppliers';
import { paymentMethodLabel } from '@/schemas/payment-methods';
import { type SupplierLeEnrollment } from '@/schemas/supplier-le-enrollments';
import { SUPPLIER_KIND_OPTIONS } from '@/schemas/suppliers';
import { PaymentTermFilter } from '@/selectors/payment-term';
import { PurchasingOrganizationFilter } from '@/selectors/purchasing-organization';
import { EnrollSupplierDialog } from './forms/EnrollSupplierDialog';

export const SuppliersPage = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const tableQuery = useSupplierLeEnrollmentsTable();
  const extendDialog = useDialog();
  const setActiveMutation = useSetSupplierLeEnrollmentActive();
  const setPostingBlockedMutation = useSetSupplierLeEnrollmentPostingBlocked();

  const columns = useMemo<ColumnDef<SupplierLeEnrollment>[]>(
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
        accessorKey: 'defaultPaymentTermName',
        header: 'Default Payment Term',
        cell: ({ row }) => <StringCell value={row.original.defaultPaymentTermName} />,
        enableSorting: false,
      },
      {
        accessorKey: 'preferredPaymentMethod',
        header: 'Payment Method',
        cell: ({ row }) => {
          const method = row.original.preferredPaymentMethod;
          return <StringCell value={method ? paymentMethodLabel(method) : null} />;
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
        enableSorting: false,
        cell: ({ row }) => (
          <StatusSwitch
            checked={row.original.isActive}
            permission={LE_SUPPLIERS.toggle}
            disabled={!row.original.supplierIsActive}
            disabledTip="Supplier inactive at organization level"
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
            checked={row.original.postingBlocked}
            permission={LE_SUPPLIERS.postingBlock}
            disabled={row.original.supplierPostingBlocked}
            disabledTip="Posting is blocked in organisation level"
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
        description="Suppliers enrolled in this legal entity: how their invoices without an order are paid, and their blocks here"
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
          <ValueFilter key="partyName" name="partyName" label="Supplier" fieldType="string" />,
          <PurchasingOrganizationFilter key="purchasingOrganizationId" multiple />,
          <SelectFilter key="kind" name="kind" label="Kind" options={SUPPLIER_KIND_OPTIONS} />,
          <PaymentTermFilter
            key="defaultPaymentTermId"
            name="defaultPaymentTermId"
            label="Default Payment Term"
            multiple
          />,
        ]}
        toolbarActions={{
          actions: (
            <Button shortcut="n" size="sm" permission={LE_SUPPLIERS.add} onClick={extendDialog.open}>
              <Plus className="mr-2 size-4" />
              Enroll Supplier
            </Button>
          ),
        }}
        emptyStateConfig={{
          icon: Truck,
          title: 'No suppliers in this legal entity',
          description: 'Enroll an organization supplier in this legal entity before its invoices can be posted here.',
          action: (
            <Button permission={LE_SUPPLIERS.add} onClick={extendDialog.open}>
              <Plus className="mr-2 size-4" />
              Enroll Supplier
            </Button>
          ),
        }}
      />

      <Dialog
        handle={extendDialog}
        icon={Truck}
        title="Enroll Supplier"
        description="Make an organization supplier billable in this legal entity."
        content={(close) => <EnrollSupplierDialog onSuccess={close} onCancel={close} />}
      />
    </div>
  );
};
