import { useQueryClient } from '@tanstack/react-query';
import { SITE_LOCATIONS } from '@vritti/commerce-permissions/locations';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import { type ColumnDef, DataTable, type RowAction, RowActions, useDataTable } from '@vritti/quantum-ui/DataTable';
import { DetailField, DetailHeader, DetailSection } from '@vritti/quantum-ui/DetailField';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { Empty } from '@vritti/quantum-ui/Empty';
import { useConfirm, useDialog, useFormatters } from '@vritti/quantum-ui/hooks';
import { PageContentDetails } from '@vritti/quantum-ui/PageContent';
import { Typography } from '@vritti/quantum-ui/Typography';
import { Boxes, Eye, MapPin, Pencil, Plus, Trash2 } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import { StockQuantityText } from '@/components/inventory-items/StockQuantityText';
import {
  LOCATION_CHILDREN_TABLE_KEY,
  LOCATION_ITEMS_TABLE_KEY,
  useDeleteLocation,
  useLocationById,
  useLocationChildrenTable,
  useLocationItemsTable,
} from '@/hooks/site/locations';
import { type LocationData, type LocationItemRow, LocationRoleLabels, LocationRoleValues } from '@/schemas/locations';
import { AddLocationDialog } from '../forms/AddLocationDialog';
import { EditLocationDialog } from '../forms/EditLocationDialog';
import { LocationDetailPanelSkeleton } from './LocationDetailPanelSkeleton';
import { LocationFillBar, LocationFillDetails } from './LocationFill';
import { LocationItemQuantsDialogContent } from './LocationItemQuantsDialogContent';
import { LOCATION_ROLE_ICON } from './LocationRow';
import { LocationStorageType } from './LocationStorageType';

interface LocationDetailPanelProps {
  selectedId: string | null;
  onSelectLocation: (id: string | null) => void;
}

export const LocationDetailPanel: React.FC<LocationDetailPanelProps> = ({ selectedId, onSelectLocation }) => {
  const { data: location, isLoading, isError, refetch } = useLocationById(selectedId);

  return (
    <PageContentDetails
      className="flex flex-col"
      isLoading={isLoading}
      loadingContent={<LocationDetailPanelSkeleton />}
      isError={isError}
      errorTitle="Couldn't load this location"
      onRetry={refetch}
      isEmpty={!location}
      emptyState={
        <Empty
          icon={<MapPin />}
          title="Select a location"
          description="Pick a location from the tree to view details and child locations."
        />
      }
    >
      {location ? <LocationDetailContent location={location} onSelectLocation={onSelectLocation} /> : null}
    </PageContentDetails>
  );
};

interface LocationDetailContentProps {
  location: LocationData;
  onSelectLocation: (id: string | null) => void;
}

const LocationDetailContent: React.FC<LocationDetailContentProps> = ({ location, onSelectLocation }) => {
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const addChildDialog = useDialog();
  const editDialog = useDialog();
  const deleteMutation = useDeleteLocation();
  const locationChildrenTableQuery = useLocationChildrenTable(location.id);
  const isZone = location.locationRole === LocationRoleValues.ZONE;
  const RoleIcon = LOCATION_ROLE_ICON[location.locationRole];

  const columns = useMemo<ColumnDef<LocationData>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Name',
      },
      {
        accessorKey: 'code',
        header: 'Code',
      },
      {
        accessorKey: 'sortOrder',
        header: 'Sort Order',
      },
      {
        accessorKey: 'locationRole',
        header: 'Role',
        cell: ({ row }) => LocationRoleLabels[row.original.locationRole],
      },
      {
        accessorKey: 'storageTypeName',
        header: 'Storage Type',
        cell: ({ row }) => <LocationStorageType location={row.original} />,
      },
      {
        id: 'fill',
        header: 'Fill',
        cell: ({ row }) => <LocationFillBar fill={row.original.fill} />,
      },
      {
        accessorKey: 'isActive',
        header: 'Status',
        cell: ({ row }) => (
          <Badge variant={row.original.isActive ? 'success' : 'destructive'}>
            {row.original.isActive ? 'Active' : 'Inactive'}
          </Badge>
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
                onClick: () => onSelectLocation(row.original.id),
              },
            ]}
          />
        ),
        enableSorting: false,
        enableHiding: false,
      },
    ],
    [onSelectLocation],
  );

  const locationChildrenTable = useDataTable({
    columns,
    query: locationChildrenTableQuery,
    slug: `location-${location.id}-children`,
    label: 'child location',
    enableRowSelection: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: LOCATION_CHILDREN_TABLE_KEY(location.id) }),
  });

  const handleDelete = () => {
    void confirm({
      title: `Delete "${location.name}"?`,
      description: 'This storage location will be permanently removed.',
      confirmLabel: 'Delete',
      variant: 'destructive',
      onConfirm: () =>
        deleteMutation.mutateAsync(location.id, {
          onSuccess: () => onSelectLocation(location.parentId),
        }),
    });
  };

  return (
    <div className="space-y-6">
      <DetailHeader
        title={location.name}
        badges={
          <>
            <Badge variant={location.isActive ? 'success' : 'destructive'}>
              {location.isActive ? 'Active' : 'Inactive'}
            </Badge>
            <Badge variant="outline">{LocationRoleLabels[location.locationRole]}</Badge>
            <Badge variant="outline">{location.code}</Badge>
          </>
        }
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={editDialog.open}
              startAdornment={<Pencil className="size-3.5" />}
              permission={SITE_LOCATIONS.edit}
            >
              Edit
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleDelete}
              disabled={!location.canDelete || deleteMutation.isPending}
              isLoading={deleteMutation.isPending}
              startAdornment={<Trash2 className="size-3.5" />}
              permission={SITE_LOCATIONS.delete}
            >
              Delete
            </Button>
          </>
        }
      />

      <div className="flex flex-nowrap items-start gap-2 overflow-x-auto">
        <DetailSection wrap>
          <DetailField className="px-4 py-2" label="Sort Order" type="number" value={location.sortOrder} />
          <DetailField
            className="px-4 py-2"
            label="Role"
            type="string"
            value={
              <span className="flex items-center gap-1.5">
                <RoleIcon className="size-4 text-muted-foreground" />
                {LocationRoleLabels[location.locationRole]}
              </span>
            }
          />
          <DetailField
            className="px-4 py-2"
            label="Child Locations"
            type="number"
            value={locationChildrenTableQuery.data?.count ?? 0}
          />
          <DetailField className="px-4 py-2" label="Parent" type="string" value={location.parentName} />
          <DetailField className="px-4 py-2" label="Area" type="string" value={location.area} />
          <DetailField
            className="px-4 py-2"
            label={isZone ? 'Default Storage Type' : 'Storage Type'}
            type="string"
            value={<LocationStorageType location={location} />}
          />
        </DetailSection>
      </div>

      <div>
        <Typography variant="overline" intent="muted" className="mb-3">
          {isZone ? 'Fill across storage locations' : 'Fill'}
        </Typography>
        <LocationFillDetails fill={location.fill} />
      </div>

      {isZone ? (
        <div>
          <Typography variant="overline" intent="muted" className="mb-3">
            Child Locations ({locationChildrenTableQuery.data?.count ?? 0})
          </Typography>
          <DataTable
            table={locationChildrenTable}
            mode="compact"
            toolbarActions={{
              actions: (
                <Button
                  shortcut="n"
                  size="sm"
                  startAdornment={<Plus className="size-4" />}
                  onClick={addChildDialog.open}
                  permission={SITE_LOCATIONS.add}
                >
                  Add Child Location
                </Button>
              ),
            }}
            emptyStateConfig={{
              icon: MapPin,
              title: 'No child locations',
              description: 'This location has no direct children.',
            }}
          />
        </div>
      ) : (
        <LocationItemsSection locationId={location.id} />
      )}

      <Dialog
        handle={addChildDialog}
        icon={MapPin}
        title="Add Child Location"
        description={`Add a child location under "${location.name}".`}
        className="max-w-3xl"
        content={(close) => (
          <AddLocationDialog
            defaultParentId={location.id}
            onSuccess={() => {
              queryClient.invalidateQueries({ queryKey: LOCATION_CHILDREN_TABLE_KEY(location.id) });
              close();
            }}
            onCancel={close}
          />
        )}
      />

      <Dialog
        handle={editDialog}
        icon={MapPin}
        title="Edit Location"
        description="Update the details for this location."
        className="max-w-3xl"
        content={(close) => <EditLocationDialog location={location} onSuccess={close} onCancel={close} />}
      />
    </div>
  );
};

interface LocationItemsSectionProps {
  locationId: string;
}

const LocationItemsSection: React.FC<LocationItemsSectionProps> = ({ locationId }) => {
  const queryClient = useQueryClient();
  const fmt = useFormatters();
  const locationItemsTableQuery = useLocationItemsTable(locationId);

  const columns = useMemo<ColumnDef<LocationItemRow>[]>(
    () => [
      {
        accessorKey: 'itemName',
        header: 'Item',
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span>{row.original.itemName}</span>
            <span className="text-xs text-muted-foreground font-mono">{row.original.itemSku}</span>
          </div>
        ),
      },
      {
        accessorKey: 'totalQuantity',
        header: 'Quantity',
        cell: ({ row }) => (
          <StockQuantityText
            quantity={row.original.display.totalQuantity}
            packQty={row.original.packQty}
            packUomSymbol={row.original.packUomSymbol}
          />
        ),
      },
      {
        accessorKey: 'availableQuantity',
        header: 'Available',
        cell: ({ row }) => (
          <StockQuantityText
            quantity={row.original.display.availableQuantity}
            packQty={row.original.availablePackQty}
            packUomSymbol={row.original.packUomSymbol}
          />
        ),
      },
      {
        accessorKey: 'totalValue',
        header: 'Value',
        cell: ({ row }) => (row.original.totalValue ? fmt.currency(row.original.totalValue).primary : '—'),
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => {
          const actions: RowAction[] = [
            {
              id: 'view',
              icon: Eye,
              label: 'View',
              dialog: {
                title: row.original.itemName,
                description: 'Stock batches and landed cost.',
                className: 'max-w-3xl',
                content: () => (
                  <LocationItemQuantsDialogContent locationId={locationId} itemId={row.original.inventoryItemId} />
                ),
              },
            },
          ];
          return <RowActions actions={actions} />;
        },
        enableSorting: false,
        enableHiding: false,
      },
    ],
    [fmt, locationId],
  );

  const locationItemsTable = useDataTable({
    columns,
    query: locationItemsTableQuery,
    slug: `location-${locationId}-items`,
    label: 'item',
    enableRowSelection: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: LOCATION_ITEMS_TABLE_KEY(locationId) }),
  });

  return (
    <div>
      <Typography variant="overline" intent="muted" className="mb-3">
        Items ({locationItemsTableQuery.data?.count ?? 0})
      </Typography>
      <DataTable
        table={locationItemsTable}
        mode="compact"
        permission={SITE_LOCATIONS.quants.view}
        emptyStateConfig={{
          icon: Boxes,
          title: 'No stock in this location',
          description: 'This location currently holds no inventory.',
        }}
      />
    </div>
  );
};
