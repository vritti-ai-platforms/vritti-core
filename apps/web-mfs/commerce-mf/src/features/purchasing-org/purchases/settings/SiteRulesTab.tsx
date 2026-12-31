import { PO_PURCHASES } from '@vritti/commerce-permissions/purchases';
import { type ColumnDef, DataTable, RowActions, StringCell, useDataTable } from '@vritti/quantum-ui/DataTable';
import { StatusSwitch } from '@vritti/quantum-ui/StatusSwitch';
import { Building2, MapPin } from 'lucide-react';
import { useMemo } from 'react';
import { usePurchaseSettings, useUpdatePurchaseSettings } from '@/hooks/purchasing-org/purchases';
import type { PurchaseSettingsRow } from '@/schemas/purchases';
import { QuarantineLocationForm } from '../forms/QuarantineLocationForm';

// Lists each site's purchasing rules: sourcing rules required, order recording and the quarantine location
export const SiteRulesTab = () => {
  const settingsQuery = usePurchaseSettings();
  const updateMutation = useUpdatePurchaseSettings();

  const columns = useMemo<ColumnDef<PurchaseSettingsRow>[]>(() => {
    const pending = (siteId: string) => updateMutation.isPending && updateMutation.variables?.siteId === siteId;
    return [
      { accessorKey: 'siteName', header: 'Site', cell: ({ row }) => row.original.siteName },
      { accessorKey: 'siteCode', header: 'Code', cell: ({ row }) => <StringCell value={row.original.siteCode} mono /> },
      {
        accessorKey: 'sourcingRulesRequired',
        header: 'Sourcing Rules Required',
        cell: ({ row }) => (
          <StatusSwitch
            checked={row.original.sourcingRulesRequired}
            permission={PO_PURCHASES.siteRules.edit}
            isLoading={pending(row.original.siteId)}
            onCheckedChange={(sourcingRulesRequired) =>
              updateMutation.mutate({ siteId: row.original.siteId, sourcingRulesRequired })
            }
            ariaLabel={`${row.original.siteName} requires sourcing rules`}
          />
        ),
      },
      {
        accessorKey: 'updateSupplierItemsFromOrders',
        header: 'Record From Orders',
        cell: ({ row }) => (
          <StatusSwitch
            checked={row.original.updateSupplierItemsFromOrders}
            permission={PO_PURCHASES.siteRules.edit}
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
                permission: PO_PURCHASES.siteRules.edit,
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
    <DataTable
      table={settingsTable}
      mode="tab"
      permission={PO_PURCHASES.siteRules.view}
      emptyStateConfig={{
        icon: Building2,
        title: 'No sites',
        description: 'The purchasing organization buys for no site yet.',
      }}
    />
  );
};
