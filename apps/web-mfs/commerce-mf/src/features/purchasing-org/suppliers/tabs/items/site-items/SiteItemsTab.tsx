import { useQueryClient } from '@tanstack/react-query';
import { PO_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import { type ColumnDef, DataTable, RowActions, StringCell, useDataTable } from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { Building2, Pencil, Plus, Trash2 } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import { SourceValidityCell } from '@/components/suppliers/SourceValidityCell';
import {
  PO_SUPPLIER_SITE_ITEMS_TABLE_KEY,
  useDeleteSupplierSiteItem,
  useSupplierSiteItemsTable,
} from '@/hooks/purchasing-org/suppliers';
import type { SupplierSiteItemRow } from '@/schemas/suppliers';
import { AddSupplierSiteItemDialog } from './forms/AddSupplierSiteItemDialog';
import { EditSupplierSiteItemDialog } from './forms/EditSupplierSiteItemDialog';

interface SiteItemsTabProps {
  supplierId: string;
  itemId: string;
}

export const SiteItemsTab: React.FC<SiteItemsTabProps> = ({ supplierId, itemId }) => {
  const queryClient = useQueryClient();
  const addDialog = useDialog();
  const supplierSiteItemsTableQuery = useSupplierSiteItemsTable(supplierId, itemId);
  const deleteMutation = useDeleteSupplierSiteItem(supplierId, itemId);

  const columns = useMemo<ColumnDef<SupplierSiteItemRow>[]>(
    () => [
      {
        accessorKey: 'siteName',
        header: 'Site',
        cell: ({ row }) => <StringCell value={row.original.siteName} />,
        enableSorting: false,
      },
      {
        accessorKey: 'siteCode',
        header: 'Code',
        cell: ({ row }) => <StringCell value={row.original.siteCode} mono />,
        enableSorting: false,
      },
      {
        accessorKey: 'isPreferred',
        header: 'Preferred',
        cell: ({ row }) => (row.original.isPreferred ? <Badge variant="success">Preferred</Badge> : '—'),
      },
      {
        accessorKey: 'isBlocked',
        header: 'Blocked',
        cell: ({ row }) => (row.original.isBlocked ? <Badge variant="destructive">Blocked</Badge> : '—'),
      },
      {
        id: 'validity',
        header: 'Valid',
        enableSorting: false,
        cell: ({ row }) => <SourceValidityCell validFrom={row.original.validFrom} validTo={row.original.validTo} />,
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
                id: 'edit',
                icon: Pencil,
                label: 'Edit',
                permission: PO_SUPPLIERS.siteItems.edit,
                dialog: {
                  title: 'Edit Site',
                  description: 'Update how this site buys the item from this supplier.',
                  content: (close) => (
                    <EditSupplierSiteItemDialog
                      supplierId={supplierId}
                      itemId={itemId}
                      supplierSiteItem={row.original}
                      onSuccess={close}
                      onCancel={close}
                    />
                  ),
                },
              },
              {
                id: 'remove',
                icon: Trash2,
                label: 'Remove',
                variant: 'destructive',
                permission: PO_SUPPLIERS.siteItems.delete,
                confirm: {
                  title: `Remove "${row.original.siteName}"?`,
                  description:
                    'The site will no longer be able to order this item from this supplier. Its price history is kept.',
                  confirmLabel: 'Remove',
                  variant: 'destructive',
                },
                onClick: () => deleteMutation.mutate(row.original.id),
              },
            ]}
          />
        ),
      },
    ],
    [supplierId, itemId, deleteMutation.mutate],
  );

  const supplierSiteItemsTable = useDataTable({
    columns,
    query: supplierSiteItemsTableQuery,
    slug: `commerce-po-supplier-item-${itemId}-site-items`,
    label: 'site',
    enableRowSelection: false,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () =>
      queryClient.invalidateQueries({ queryKey: PO_SUPPLIER_SITE_ITEMS_TABLE_KEY(supplierId, itemId) }),
  });

  return (
    <>
      <DataTable
        table={supplierSiteItemsTable}
        mode="tab"
        permission={PO_SUPPLIERS.siteItems.view}
        toolbarActions={{
          actions: (
            <Button
              size="sm"
              permission={PO_SUPPLIERS.siteItems.add}
              startAdornment={<Plus className="size-4" />}
              onClick={addDialog.open}
            >
              Add Site
            </Button>
          ),
        }}
        emptyStateConfig={{
          icon: Building2,
          title: 'Not set up at any site',
          description: 'Add a site to let it order this item from this supplier.',
          action: (
            <Button
              permission={PO_SUPPLIERS.siteItems.add}
              startAdornment={<Plus className="size-4" />}
              onClick={addDialog.open}
            >
              Add Site
            </Button>
          ),
        }}
      />

      <Dialog
        handle={addDialog}
        icon={Building2}
        title="Add Site"
        description="Set this item up at a site of the purchasing organization."
        content={(close) => (
          <AddSupplierSiteItemDialog supplierId={supplierId} itemId={itemId} onSuccess={close} onCancel={close} />
        )}
      />
    </>
  );
};
