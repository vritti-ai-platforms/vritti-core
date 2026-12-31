import { useQueryClient } from '@tanstack/react-query';
import { ORG_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import {
  type ColumnDef,
  DataTable,
  getSelectionColumn,
  RowActions,
  StringCell,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { SelectFilter } from '@vritti/quantum-ui/Select';
import { StatusSwitch } from '@vritti/quantum-ui/StatusSwitch';
import { buildSlug } from '@vritti/quantum-ui/slug';
import { ValueFilter } from '@vritti/quantum-ui/ValueFilter';
import { CircleCheck, CircleSlash, Eye, Plus, Settings2, Truck } from 'lucide-react';
import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { InternalSupplierBadge } from '@/components/suppliers/InternalSupplierBadge';
import {
  ORG_SUPPLIERS_TABLE_KEY,
  useBulkSetSupplierActive,
  useSetSupplierActive,
  useSetSupplierPostingBlocked,
  useSetSupplierPurchasingBlocked,
  useSuppliersTable,
} from '@/hooks/organization/suppliers';
import { SUPPLIER_KIND_OPTIONS, type SupplierData } from '@/schemas/suppliers';
import { InventoryItemFilter } from '@/selectors/inventory-item';
import { AddSupplierDialog } from './forms/AddSupplierDialog';

const YES_NO_OPTIONS = [
  { label: 'Yes', value: 'true' },
  { label: 'No', value: 'false' },
];

export const SuppliersPage = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const suppliersTableQuery = useSuppliersTable();
  const addDialog = useDialog();
  const setActiveMutation = useSetSupplierActive();
  const setPurchasingBlockedMutation = useSetSupplierPurchasingBlocked();
  const setPostingBlockedMutation = useSetSupplierPostingBlocked();
  const bulkSetActiveMutation = useBulkSetSupplierActive();

  const columns = useMemo<ColumnDef<SupplierData>[]>(
    () => [
      getSelectionColumn<SupplierData>(),
      {
        accessorKey: 'partyName',
        header: 'Supplier',
        enableSorting: true,
        cell: ({ row }) => (
          <div className="flex flex-col items-center gap-0.5">
            <div className="flex flex-wrap items-center justify-center gap-2">
              <StringCell value={row.original.partyName} />
              {row.original.supplyingSite && <InternalSupplierBadge site={row.original.supplyingSite} />}
              {row.original.isCarrier && <Badge variant="secondary">Carrier</Badge>}
              {row.original.isCustomsAgent && <Badge variant="secondary">Customs Agent</Badge>}
              {row.original.isInsurer && <Badge variant="secondary">Insurer</Badge>}
            </div>
            <StringCell value={row.original.code} mono className="text-xs text-muted-foreground" />
          </div>
        ),
      },
      {
        accessorKey: 'isActive',
        header: 'Status',
        cell: ({ row }) => (
          <StatusSwitch
            checked={row.original.isActive}
            permission={ORG_SUPPLIERS.toggle}
            isLoading={setActiveMutation.isPending && setActiveMutation.variables?.id === row.original.id}
            onCheckedChange={(isActive) => setActiveMutation.mutate({ id: row.original.id, isActive })}
            ariaLabel={`Mark ${row.original.partyName} active`}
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
            permission={ORG_SUPPLIERS.purchasingBlock}
            isLoading={
              setPurchasingBlockedMutation.isPending && setPurchasingBlockedMutation.variables?.id === row.original.id
            }
            onCheckedChange={(purchasingBlocked) =>
              setPurchasingBlockedMutation.mutate({ id: row.original.id, purchasingBlocked })
            }
            ariaLabel={`Block purchasing from ${row.original.partyName} in every purchasing organization`}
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
            permission={ORG_SUPPLIERS.postingBlock}
            isLoading={
              setPostingBlockedMutation.isPending && setPostingBlockedMutation.variables?.id === row.original.id
            }
            onCheckedChange={(postingBlocked) =>
              setPostingBlockedMutation.mutate({ id: row.original.id, postingBlocked })
            }
            ariaLabel={`Block posting ${row.original.partyName}'s invoices and payments in every legal entity`}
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
                permission: ORG_SUPPLIERS.view,
                onClick: () => navigate(buildSlug(row.original.partyName, row.original.id)),
              },
            ]}
          />
        ),
        enableSorting: false,
        enableHiding: false,
      },
    ],
    [navigate, setActiveMutation, setPurchasingBlockedMutation, setPostingBlockedMutation],
  );

  const suppliersTable = useDataTable({
    columns,
    slug: 'commerce-org-suppliers',
    label: 'supplier',
    query: suppliersTableQuery,
    enableRowSelection: true,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: ORG_SUPPLIERS_TABLE_KEY }),
  });
  const { table } = suppliersTable;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Suppliers"
        description="Every supplier of the organization, kept once, with what it sells"
        actions={
          <Button
            size="sm"
            variant="outline"
            permission={ORG_SUPPLIERS.purchasingOrgRules.view}
            startAdornment={<Settings2 className="size-4" />}
            onClick={() => navigate('settings')}
          >
            Purchasing Org Rules
          </Button>
        }
      />

      <DataTable
        table={suppliersTable}
        permission={ORG_SUPPLIERS.view}
        selectActions={(rows) => {
          const ids = rows.map((row) => row.original.id);
          const resetSelection = { onSuccess: () => table.resetRowSelection() };
          return (
            <>
              <Button
                size="sm"
                variant="outline"
                permission={ORG_SUPPLIERS.toggle}
                startAdornment={<CircleCheck className="size-4" />}
                isLoading={bulkSetActiveMutation.isPending && bulkSetActiveMutation.variables?.isActive === true}
                disabled={bulkSetActiveMutation.isPending}
                onClick={() => bulkSetActiveMutation.mutate({ ids, isActive: true }, resetSelection)}
              >
                Mark Active
              </Button>
              <Button
                size="sm"
                variant="outline"
                permission={ORG_SUPPLIERS.toggle}
                startAdornment={<CircleSlash className="size-4" />}
                isLoading={bulkSetActiveMutation.isPending && bulkSetActiveMutation.variables?.isActive === false}
                disabled={bulkSetActiveMutation.isPending}
                onClick={() => bulkSetActiveMutation.mutate({ ids, isActive: false }, resetSelection)}
              >
                Mark Inactive
              </Button>
            </>
          );
        }}
        searchConfig={{
          columns: [
            { id: 'partyName', label: 'Supplier' },
            { id: 'code', label: 'Code' },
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
          <ValueFilter key="code" name="code" label="Code" fieldType="string" />,
          <ValueFilter key="partyName" name="partyName" label="Supplier" fieldType="string" />,
          <SelectFilter key="kind" name="kind" label="Kind" options={SUPPLIER_KIND_OPTIONS} />,
          <SelectFilter key="isCarrier" name="isCarrier" label="Carrier" options={YES_NO_OPTIONS} />,
          <SelectFilter key="isCustomsAgent" name="isCustomsAgent" label="Customs Agent" options={YES_NO_OPTIONS} />,
          <SelectFilter key="isInsurer" name="isInsurer" label="Insurer" options={YES_NO_OPTIONS} />,
          <InventoryItemFilter key="inventoryItemId" />,
        ]}
        toolbarActions={{
          actions: (
            <Button shortcut="n" size="sm" permission={ORG_SUPPLIERS.add} onClick={addDialog.open}>
              <Plus className="mr-2 size-4" />
              Add Supplier
            </Button>
          ),
        }}
        emptyStateConfig={{
          icon: Truck,
          title: 'No suppliers',
          description: 'Add your first supplier to start managing procurement.',
          action: (
            <Button permission={ORG_SUPPLIERS.add} onClick={addDialog.open}>
              <Plus className="mr-2 size-4" />
              Add Supplier
            </Button>
          ),
        }}
      />

      <Dialog
        handle={addDialog}
        icon={Truck}
        title="Add Supplier"
        description="Create a new supplier in your directory."
        className="max-w-3xl"
        content={(close) => <AddSupplierDialog onSuccess={close} onCancel={close} />}
      />
    </div>
  );
};
