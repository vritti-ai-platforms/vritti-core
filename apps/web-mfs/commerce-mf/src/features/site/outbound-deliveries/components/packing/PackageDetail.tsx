import { SITE_OUTBOUND_DELIVERIES } from '@vritti/commerce-permissions/outbound-deliveries';
import { Button } from '@vritti/quantum-ui/Button';
import { type ColumnDef, DataTable, RowActions, StringCell, useDataTable } from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import Decimal from '@vritti/quantum-ui/decimal';
import { useConfirm, useDataDialog, useDialog, useFormatters } from '@vritti/quantum-ui/hooks';
import { Tabs } from '@vritti/quantum-ui/Tabs';
import { Typography } from '@vritti/quantum-ui/Typography';
import { Lock, LockOpen, Package, PackageMinus, PackagePlus, Plus, ScanBarcode, Trash2 } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import {
  useDeleteOutboundDeliveryPackage,
  useReopenOutboundDeliveryPackage,
  useUnpackOutboundDeliveryPackageItem,
  useUpdateOutboundDeliveryPackageMaterial,
} from '@/hooks/site/outbound-deliveries';
import {
  type OutboundDeliveryPackage,
  type OutboundDeliveryPackageItem,
  type OutboundDeliveryPackageMaterial,
  type OutboundDeliveryPickList,
  outboundDeliveryPackingProgress,
} from '@/schemas/outbound-deliveries';
import { AddPackageMaterialDialog } from '../../forms/packing/AddPackageMaterialDialog';
import { type RestockAction, RestockMaterialDialog } from '../../forms/packing/RestockMaterialDialog';
import { SealPackageDialog } from '../../forms/packing/SealPackageDialog';
import { amountText, packageTypeName } from '../outbound-delivery-packing';
import { MaterialQuantityStepper } from './MaterialQuantityStepper';

// Material used less of, which asks where what is taken out goes
type LoweredMaterial = Extract<RestockAction, { kind: 'lower' }>;

interface PackageDetailProps {
  deliveryId: string;
  pickList: OutboundDeliveryPickList;
  pkg: OutboundDeliveryPackage;
  onDeleted: () => void;
  editable?: boolean;
  isTarget?: boolean;
  onScanInto?: () => void;
}

// One package of the delivery: the stock packed into it, which can be taken back out; its packaging material, with
// steppers, Remove and Add Material; its size and weight; and Seal or Reopen, or Delete while it is open and empty
export const PackageDetail: React.FC<PackageDetailProps> = ({
  deliveryId,
  pickList,
  pkg,
  onDeleted,
  editable = true,
  isTarget = false,
  onScanInto,
}) => {
  const fmt = useFormatters();
  const confirm = useConfirm();
  const sealDialog = useDialog();
  const addMaterialDialog = useDialog();
  // deleting a package with material, and using less of one, each ask where the material goes
  const deleteDialog = useDialog();
  const lowerDialog = useDataDialog<LoweredMaterial>();

  const unpackMutation = useUnpackOutboundDeliveryPackageItem();
  const updateMaterialMutation = useUpdateOutboundDeliveryPackageMaterial();
  const reopenMutation = useReopenOutboundDeliveryPackage();
  const deleteMutation = useDeleteOutboundDeliveryPackage({ onSuccess: onDeleted });

  const isSealed = pkg.sealedAt !== null;
  const isEmpty = pkg.items.length === 0;
  const locked = !editable || isSealed;
  const lockedTip = editable
    ? 'Reopen the package to change it'
    : 'Packing is complete; the package can no longer change';
  const progress = outboundDeliveryPackingProgress(pickList.lines);
  const notPacked = Decimal.max(0, new Decimal(progress.total).minus(progress.packed)).toNumber();

  // The delivery line each packed pick belongs to, so a bundle's components read against what was ordered
  const lineNames = useMemo(
    () => new Map(pickList.lines.flatMap((line) => line.picks.map((pick) => [pick.allocationId, line.name] as const))),
    [pickList.lines],
  );

  // A package with material asks where the material goes; an empty one with none just confirms
  const handleDelete = () => {
    if (pkg.materials.length > 0) {
      deleteDialog.open();
      return;
    }
    void confirm({
      title: `Delete Package ${pkg.sequence}?`,
      description: `Package ${pkg.sequence} (${pkg.label}) is removed from the outbound delivery. It holds no stock and no packaging material.`,
      confirmLabel: 'Delete Package',
      variant: 'destructive',
      onConfirm: () => deleteMutation.mutateAsync({ id: deliveryId, packageId: pkg.id, restockLocationId: null }),
    });
  };

  const itemColumns = useMemo<ColumnDef<OutboundDeliveryPackageItem>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Item',
        cell: ({ row }) => {
          const item = row.original;
          const lineName = lineNames.get(item.allocationId);
          const details = [
            item.sku,
            item.lotNumber ? `Lot ${item.lotNumber}` : null,
            item.serialNumber ? `Serial ${item.serialNumber}` : null,
            lineName && lineName !== item.name ? `For ${lineName}` : null,
          ].filter(Boolean);
          return (
            <div className="min-w-0">
              <Typography variant="body2" className="truncate font-medium">
                {item.name}
              </Typography>
              {details.length > 0 && (
                <Typography variant="caption" intent="muted" className="block truncate">
                  {details.join(' · ')}
                </Typography>
              )}
            </div>
          );
        },
      },
      {
        accessorKey: 'quantity',
        header: 'Quantity',
        cell: ({ row }) => <StringCell value={amountText(fmt, row.original.quantity, row.original.uomSymbol)} mono />,
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => (
          <RowActions
            actions={[
              {
                id: 'take-out',
                icon: Trash2,
                label: 'Take Out',
                variant: 'destructive',
                permission: SITE_OUTBOUND_DELIVERIES.packages.delete,
                disabled: locked || unpackMutation.isPending,
                disabledTip: locked ? lockedTip : undefined,
                onClick: () =>
                  unpackMutation.mutate({ id: deliveryId, packageId: pkg.id, packageItemId: row.original.id }),
              },
            ]}
          />
        ),
        enableSorting: false,
        enableHiding: false,
      },
    ],
    [fmt, lineNames, locked, lockedTip, deliveryId, pkg.id, unpackMutation.isPending, unpackMutation.mutate],
  );

  const materialColumns = useMemo<ColumnDef<OutboundDeliveryPackageMaterial>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Material',
        cell: ({ row }) => (
          <div className="min-w-0">
            <Typography variant="body2" className="truncate font-medium">
              {row.original.name}
            </Typography>
            <Typography variant="caption" intent="muted" className="block truncate">
              {row.original.fromType ? 'From the packaging type' : 'Added'}
            </Typography>
          </div>
        ),
      },
      {
        accessorKey: 'sourceLocationName',
        header: 'Taken From',
        cell: ({ row }) => <StringCell value={row.original.sourceLocationName} />,
      },
      {
        accessorKey: 'quantity',
        header: 'Quantity',
        size: 360,
        cell: ({ row }) => {
          const material = row.original;
          return (
            <MaterialQuantityStepper
              material={material}
              locked={locked}
              lockedTip={lockedTip}
              pending={updateMaterialMutation.isPending}
              onRaise={(quantity) =>
                updateMaterialMutation.mutate({ id: deliveryId, packageId: pkg.id, materialId: material.id, quantity })
              }
              onLower={(quantity) => lowerDialog.open({ kind: 'lower', material, quantity })}
            />
          );
        },
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => (
          <RowActions
            actions={[
              {
                id: 'remove',
                icon: Trash2,
                label: 'Remove',
                variant: 'destructive',
                permission: SITE_OUTBOUND_DELIVERIES.packages.delete,
                disabled: locked,
                disabledTip: lockedTip,
                dialog: {
                  title: `Remove ${row.original.name}`,
                  description: `Take ${row.original.name} out of Package ${pkg.sequence}, back into stock or written off.`,
                  content: (close) => (
                    <RestockMaterialDialog
                      deliveryId={deliveryId}
                      pkg={pkg}
                      action={{ kind: 'remove', material: row.original }}
                      onSuccess={close}
                      onCancel={close}
                    />
                  ),
                },
              },
            ]}
          />
        ),
        enableSorting: false,
        enableHiding: false,
      },
    ],
    [
      locked,
      lockedTip,
      deliveryId,
      pkg,
      lowerDialog.open,
      updateMaterialMutation.isPending,
      updateMaterialMutation.mutate,
    ],
  );

  const itemsTable = useDataTable({
    columns: itemColumns,
    slug: `commerce-site-outbound-delivery-package-${pkg.id}-items`,
    label: 'item',
    query: { data: { result: pkg.items, count: pkg.items.length }, isLoading: false },
    enableRowSelection: false,
    enableSorting: false,
  });

  const materialsTable = useDataTable({
    columns: materialColumns,
    slug: `commerce-site-outbound-delivery-package-${pkg.id}-materials`,
    label: 'material',
    query: { data: { result: pkg.materials, count: pkg.materials.length }, isLoading: false },
    enableRowSelection: false,
    enableSorting: false,
  });

  const addMaterialButton = (
    <Button
      shortcut="n"
      size="sm"
      variant="outline"
      startAdornment={<Plus className="size-4" />}
      permission={SITE_OUTBOUND_DELIVERIES.packages.add}
      disabled={locked}
      disabledTip={lockedTip}
      onClick={addMaterialDialog.open}
    >
      Add Material
    </Button>
  );

  return (
    <div className="relative flex h-full min-h-0 flex-col gap-6">
      <div className="absolute top-0 right-0 z-10 flex items-center gap-2">
        {!isSealed && !isTarget && onScanInto && (
          <Button
            size="sm"
            variant="outline"
            startAdornment={<ScanBarcode className="size-4" />}
            permission={SITE_OUTBOUND_DELIVERIES.edit}
            disabled={!editable}
            disabledTip={editable ? undefined : lockedTip}
            onClick={onScanInto}
          >
            Scan Into This Package
          </Button>
        )}
        <Button
          size="sm"
          variant="outline"
          className="text-destructive-ink hover:text-destructive-ink"
          startAdornment={<Trash2 className="size-4" />}
          permission={SITE_OUTBOUND_DELIVERIES.packages.delete}
          disabled={!editable || isSealed || !isEmpty || deleteMutation.isPending}
          disabledTip={
            !editable
              ? lockedTip
              : isSealed
                ? 'Reopen the package to delete it'
                : !isEmpty
                  ? 'Take every item out to delete the package'
                  : undefined
          }
          onClick={handleDelete}
        >
          Delete Package
        </Button>
        {isSealed ? (
          <Button
            size="sm"
            variant="outline"
            startAdornment={<LockOpen className="size-4" />}
            permission={SITE_OUTBOUND_DELIVERIES.packages.edit}
            disabled={!editable || reopenMutation.isPending}
            disabledTip={editable ? undefined : lockedTip}
            onClick={() => reopenMutation.mutate({ id: deliveryId, packageId: pkg.id })}
          >
            Reopen Package {pkg.sequence}
          </Button>
        ) : (
          <Button
            size="sm"
            startAdornment={<Lock className="size-4" />}
            permission={SITE_OUTBOUND_DELIVERIES.packages.edit}
            disabled={!editable || isEmpty}
            disabledTip={editable ? 'Put something in the package first' : lockedTip}
            onClick={sealDialog.open}
          >
            Seal Package {pkg.sequence}
          </Button>
        )}
      </div>

      <Tabs
        tabs={[
          {
            value: 'items',
            label: 'Items',
            count: pkg.items.length,
            content: (
              <DataTable
                table={itemsTable}
                mode="fill"
                permission={SITE_OUTBOUND_DELIVERIES.packages.view}
                emptyStateConfig={{
                  icon: ScanBarcode,
                  title: `Nothing in Package ${pkg.sequence} yet`,
                  description: 'Scan items into it from Not packed; they show here.',
                }}
              />
            ),
          },
          {
            value: 'materials',
            label: 'Packaging Material',
            count: pkg.materials.length,
            content: (
              <DataTable
                table={materialsTable}
                mode="fill"
                permission={SITE_OUTBOUND_DELIVERIES.packages.view}
                toolbarActions={{ actions: addMaterialButton }}
                emptyStateConfig={{
                  icon: Package,
                  title: 'No packaging material',
                  description:
                    'The item ships as it is. Add the material the package uses, such as a box or bubble wrap.',
                  action: addMaterialButton,
                }}
              />
            ),
          },
        ]}
      />

      <Dialog
        handle={sealDialog}
        icon={Lock}
        title={`Seal Package ${pkg.sequence}`}
        description={
          pkg.packagingTypeId
            ? `${packageTypeName(pkg)}. Size prefilled from the packaging type; weigh the package and enter its weight.`
            : 'The item ships in its own packaging. Enter its weight, and its size if it has one.'
        }
        content={(close) => (
          <SealPackageDialog
            deliveryId={deliveryId}
            pkg={pkg}
            notPacked={notPacked}
            onSuccess={close}
            onCancel={close}
          />
        )}
      />
      <Dialog
        handle={addMaterialDialog}
        icon={PackagePlus}
        title="Add Material"
        description={`Tick the packaging items Package ${pkg.sequence} uses and enter how much of each. They leave stock now.`}
        className="max-w-3xl"
        content={(close) => (
          <AddPackageMaterialDialog deliveryId={deliveryId} pkg={pkg} onSuccess={close} onCancel={close} />
        )}
      />
      <Dialog
        handle={deleteDialog}
        icon={Trash2}
        iconVariant="destructive"
        title={`Delete Package ${pkg.sequence}?`}
        description={`Package ${pkg.sequence} is removed from the outbound delivery. Say where its packaging material goes.`}
        content={(close) => (
          <RestockMaterialDialog
            deliveryId={deliveryId}
            pkg={pkg}
            action={{ kind: 'deletePackage' }}
            onSuccess={() => {
              close();
              onDeleted();
            }}
            onCancel={close}
          />
        )}
      />
      <Dialog
        handle={lowerDialog}
        icon={PackageMinus}
        title={(lowered) => `Use Less ${lowered.material.name}`}
        description="Say where the material taken out goes."
        render={(close, lowered) => (
          <RestockMaterialDialog
            deliveryId={deliveryId}
            pkg={pkg}
            action={lowered}
            onSuccess={close}
            onCancel={close}
          />
        )}
      />
    </div>
  );
};
