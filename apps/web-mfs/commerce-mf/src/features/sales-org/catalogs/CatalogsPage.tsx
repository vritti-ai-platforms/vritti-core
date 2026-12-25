import { useQueryClient } from '@tanstack/react-query';
import { SO_CATALOGS } from '@vritti/commerce-permissions/catalogs';
import { Button } from '@vritti/quantum-ui/Button';
import {
  type ColumnDef,
  DataTable,
  NumberCell,
  RowActions,
  StringCell,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { StatusSwitch } from '@vritti/quantum-ui/StatusSwitch';
import { buildSlug } from '@vritti/quantum-ui/slug';
import { BookOpen, Eye, Plus } from 'lucide-react';
import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { SO_CATALOGS_TABLE_KEY, useCatalogsTable, useSetCatalogActive } from '@/hooks/sales-org/catalogs';
import type { CatalogData } from '@/schemas/catalogs';
import { AddCatalogDialog } from './forms/CatalogDialog';

// The catalog this sales organization sells from through each of its channels
export const CatalogsPage = () => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const tableQuery = useCatalogsTable();
  const addDialog = useDialog();
  const setActiveMutation = useSetCatalogActive();

  const columns = useMemo<ColumnDef<CatalogData>[]>(
    () => [
      { accessorKey: 'name', header: 'Name', enableSorting: true },
      {
        accessorKey: 'distributionChannelName',
        header: 'Channel',
        enableSorting: false,
      },
      {
        accessorKey: 'pricingSchemeName',
        header: 'Pricing Scheme',
        enableSorting: false,
      },
      {
        accessorKey: 'currencyCode',
        header: 'Currency',
        cell: ({ row }) => <StringCell value={row.original.currencyCode} mono />,
        enableSorting: false,
      },
      {
        accessorKey: 'listingCount',
        header: 'Listings',
        cell: ({ row }) => <NumberCell value={row.original.listingCount} />,
        enableSorting: false,
      },
      {
        accessorKey: 'isActive',
        header: 'Status',
        cell: ({ row }) => (
          <StatusSwitch
            checked={row.original.isActive}
            permission={SO_CATALOGS.toggle}
            isLoading={setActiveMutation.isPending && setActiveMutation.variables?.id === row.original.id}
            onCheckedChange={(isActive) => setActiveMutation.mutate({ id: row.original.id, isActive })}
            ariaLabel={`Mark ${row.original.name} active`}
          />
        ),
        enableSorting: true,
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
                onClick: () => navigate(buildSlug(row.original.name, row.original.id)),
              },
            ]}
          />
        ),
        enableSorting: false,
        enableHiding: false,
      },
    ],
    [navigate, setActiveMutation],
  );

  const table = useDataTable({
    columns,
    slug: 'commerce-so-catalogs',
    label: 'catalog',
    query: tableQuery,
    enableRowSelection: false,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: SO_CATALOGS_TABLE_KEY }),
  });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Catalogs"
        description="What this sales organization sells through each channel, and at what price."
      />

      <DataTable
        table={table}
        permission={SO_CATALOGS.view}
        searchConfig={{ columns: [{ id: 'name', label: 'Name' }], searchAll: true }}
        toolbarActions={{
          actions: (
            <Button
              shortcut="n"
              size="sm"
              startAdornment={<Plus className="size-4" />}
              onClick={addDialog.open}
              permission={SO_CATALOGS.add}
            >
              Add Catalog
            </Button>
          ),
        }}
        emptyStateConfig={{
          icon: BookOpen,
          title: 'No catalogs',
          description: 'Add a catalog for a channel to start listing and pricing what it sells.',
          action: (
            <Button startAdornment={<Plus className="size-4" />} onClick={addDialog.open} permission={SO_CATALOGS.add}>
              Add Catalog
            </Button>
          ),
        }}
      />

      <Dialog
        handle={addDialog}
        icon={BookOpen}
        title="Add Catalog"
        description="One catalog per channel this sales organization sells through."
        content={(close) => <AddCatalogDialog onSuccess={close} onCancel={close} />}
      />
    </div>
  );
};
