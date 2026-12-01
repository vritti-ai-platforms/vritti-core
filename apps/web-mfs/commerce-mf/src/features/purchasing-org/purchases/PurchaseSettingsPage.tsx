import { PO_PURCHASES } from '@vritti/commerce-permissions/purchases';
import { type ColumnDef, DataTable, RowActions, StringCell, useDataTable } from '@vritti/quantum-ui/DataTable';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { StatusSwitch } from '@vritti/quantum-ui/StatusSwitch';
import { Building2, MapPin } from 'lucide-react';
import { useMemo } from 'react';
import { usePurchaseSettings, useUpdatePurchaseSettings } from '@/hooks/purchasing-org/purchases';
import type { PurchaseSettingsRow } from '@/schemas/purchases';
import { QuarantineLocationForm } from './forms/QuarantineLocationForm';

// The purchasing rules of each site of the purchasing organization: whether it buys only from its source list, whether
// a sent order records what it ordered, and where receipts wait while quality check holds them
export const PurchaseSettingsPage = () => {
  const settingsQuery = usePurchaseSettings();
  const updateMutation = useUpdatePurchaseSettings();

  const columns = useMemo<ColumnDef<PurchaseSettingsRow>[]>(() => {
    const pending = (siteId: string) => updateMutation.isPending && updateMutation.variables?.siteId === siteId;
    return [
      { accessorKey: 'siteName', header: 'Site', cell: ({ row }) => row.original.siteName },
      { accessorKey: 'siteCode', header: 'Code', cell: ({ row }) => <StringCell value={row.original.siteCode} mono /> },
      {
        accessorKey: 'supplierItemsRequired',
        header: 'Source List Only',
        cell: ({ row }) => (
          <StatusSwitch
            checked={row.original.supplierItemsRequired}
            permission={PO_PURCHASES.settings.edit}
            isLoading={pending(row.original.siteId)}
            onCheckedChange={(supplierItemsRequired) =>
              updateMutation.mutate({ siteId: row.original.siteId, supplierItemsRequired })
            }
            ariaLabel={`${row.original.siteName} buys only from its source list`}
          />
        ),
      },
      {
        accessorKey: 'updateSupplierItemsFromOrders',
        header: 'Record From Orders',
        cell: ({ row }) => (
          <StatusSwitch
            checked={row.original.updateSupplierItemsFromOrders}
            permission={PO_PURCHASES.settings.edit}
            isLoading={pending(row.original.siteId)}
            onCheckedChange={(updateSupplierItemsFromOrders) =>
              updateMutation.mutate({ siteId: row.original.siteId, updateSupplierItemsFromOrders })
            }
            ariaLabel={`A sent order records the supplier items ${row.original.siteName} orders`}
          />
        ),
      },
      {
        accessorKey: 'quarantineLocationName',
        header: 'Quarantine Location',
        cell: ({ row }) => <StringCell value={row.original.quarantineLocationName} />,
      },
      {
        id: 'actions',
        header: '',
        enableHiding: false,
        cell: ({ row }) => (
          <RowActions
            actions={[
              {
                id: 'quarantine',
                icon: MapPin,
                label: 'Set Quarantine Location',
                permission: PO_PURCHASES.settings.edit,
                dialog: {
                  title: 'Set Quarantine Location',
                  description: `Where ${row.original.siteName}'s receipts wait while a supplier's quality check holds them.`,
                  content: (close) => (
                    <QuarantineLocationForm settings={row.original} onSuccess={close} onCancel={close} />
                  ),
                },
              },
            ]}
          />
        ),
      },
    ];
  }, [updateMutation]);

  const settingsTable = useDataTable({
    columns,
    query: {
      data: settingsQuery.data ? { result: settingsQuery.data, count: settingsQuery.data.length } : undefined,
      isLoading: settingsQuery.isLoading,
    },
    slug: 'commerce-po-purchase-settings',
    label: 'site',
    enableRowSelection: false,
    enableSorting: false,
  });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Site Rules" description="How each site of the purchasing organization buys and receives" />
      <DataTable
        table={settingsTable}
        permission={PO_PURCHASES.settings.view}
        emptyStateConfig={{
          icon: Building2,
          title: 'No sites',
          description: 'The purchasing organization buys for no site yet.',
        }}
      />
    </div>
  );
};
