import { SITE_ORDERS } from '@vritti/commerce-permissions/orders';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import { type ColumnDef, DataTable, RowActions, StringCell, useDataTable } from '@vritti/quantum-ui/DataTable';
import { DetailField } from '@vritti/quantum-ui/DetailField';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import Decimal from '@vritti/quantum-ui/decimal';
import { useConfirm, useDialog, useFormatters } from '@vritti/quantum-ui/hooks';
import { Typography } from '@vritti/quantum-ui/Typography';
import { Lock, LockOpen, Minus, Package, PackageMinus, PackagePlus, Plus, ScanBarcode, Trash2, X } from 'lucide-react';
import type React from 'react';
import { useMemo, useState } from 'react';
import {
  useDeleteOrderPackage,
  useReopenOrderPackage,
  useUnpackOrderPackageItem,
  useUpdateOrderPackageMaterial,
} from '@/hooks/site/orders';
import type { OrderPackage, OrderPackageItem, OrderPackageMaterial, OrderPickList } from '@/schemas/orders';
import { AddPackageMaterialDialog } from '../../forms/AddPackageMaterialDialog';
import { type RestockAction, RestockMaterialDialog } from '../../forms/RestockMaterialDialog';
import { SealPackageDialog } from '../../forms/SealPackageDialog';
import { amountText, kgText, packageSizeText, packageTypeName, packageUnits } from '../order-packing';

interface PackageDetailProps {
  orderId: string;
  pickList: OrderPickList;
  pkg: OrderPackage;
  onDeleted: () => void;
  editable?: boolean;
}

const STEP = 1;

// One package of the order: the stock packed into it, which can be taken back out; its packaging material, with
// steppers, Remove and Add Material; its size and weight; and Seal or Reopen, or Delete while it is open and empty
export const PackageDetail: React.FC<PackageDetailProps> = ({ orderId, pickList, pkg, onDeleted, editable = true }) => {
  const fmt = useFormatters();
  const confirm = useConfirm();
  const sealDialog = useDialog();
  const addMaterialDialog = useDialog();
  const restockDialog = useDialog();
  const [restockAction, setRestockAction] = useState<RestockAction | null>(null);

  const unpackMutation = useUnpackOrderPackageItem();
  const updateMaterialMutation = useUpdateOrderPackageMaterial();
  const reopenMutation = useReopenOrderPackage();
  const deleteMutation = useDeleteOrderPackage({ onSuccess: onDeleted });

  const isSealed = pkg.sealedAt !== null;
  const isEmpty = pkg.items.length === 0;
  const locked = !editable || isSealed;
  const lockedTip = editable
    ? 'Reopen the package to change it'
    : 'Packing is complete; the package can no longer change';
  const kg = (grams: number | null) => (grams === null ? null : kgText(fmt, grams));

  // The order line each packed pick belongs to, so a bundle's components read against what was ordered
  const lineNames = useMemo(
    () => new Map(pickList.lines.flatMap((line) => line.picks.map((pick) => [pick.allocationId, line.name] as const))),
    [pickList.lines],
  );

  // A package with material asks where the material goes; an empty one with none just confirms
  const handleDelete = async () => {
    if (pkg.materials.length > 0) {
      setRestockAction({ kind: 'deletePackage' });
      restockDialog.open();
      return;
    }
    const confirmed = await confirm({
      title: `Delete Package ${pkg.sequence}?`,
      description: `Package ${pkg.sequence} (${pkg.label}) is removed from the order. It holds no stock and no packaging material.`,
      confirmLabel: 'Delete Package',
      variant: 'destructive',
    });
    if (confirmed) deleteMutation.mutate({ id: orderId, packageId: pkg.id, restockLocationId: null });
  };

  const itemColumns = useMemo<ColumnDef<OrderPackageItem>[]>(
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
                icon: X,
                label: 'Take Out',
                permission: SITE_ORDERS.packages.delete,
                disabled: locked || unpackMutation.isPending,
                disabledTip: locked ? lockedTip : undefined,
                onClick: () =>
                  unpackMutation.mutate({ id: orderId, packageId: pkg.id, packageItemId: row.original.id }),
              },
            ]}
          />
        ),
        enableSorting: false,
        enableHiding: false,
      },
    ],
    [fmt, lineNames, locked, lockedTip, orderId, pkg.id, unpackMutation.isPending, unpackMutation.mutate],
  );

  const materialColumns = useMemo<ColumnDef<OrderPackageMaterial>[]>(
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
        cell: ({ row }) => {
          const material = row.original;
          const lower = new Decimal(material.quantity).minus(STEP).toNumber();
          return (
            <div className="flex w-fit items-center gap-1">
              <Button
                variant="outline"
                size="icon-sm"
                aria-label={`Less ${material.name}`}
                permission={SITE_ORDERS.packages.edit}
                disabled={locked || lower <= 0 || updateMaterialMutation.isPending}
                disabledTip={locked ? lockedTip : lower <= 0 ? 'Use Remove to take it all out' : undefined}
                onClick={() => {
                  setRestockAction({ kind: 'lower', material, quantity: lower });
                  restockDialog.open();
                }}
              >
                <Minus className="size-4" />
              </Button>
              <StringCell
                value={amountText(fmt, material.quantity, material.uomSymbol)}
                mono
                className="min-w-16 text-center"
              />
              <Button
                variant="outline"
                size="icon-sm"
                aria-label={`More ${material.name}`}
                permission={SITE_ORDERS.packages.edit}
                disabled={locked || updateMaterialMutation.isPending}
                disabledTip={locked ? lockedTip : undefined}
                onClick={() =>
                  updateMaterialMutation.mutate({
                    id: orderId,
                    packageId: pkg.id,
                    materialId: material.id,
                    quantity: new Decimal(material.quantity).plus(STEP).toNumber(),
                  })
                }
              >
                <Plus className="size-4" />
              </Button>
            </div>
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
                permission: SITE_ORDERS.packages.delete,
                disabled: locked,
                disabledTip: lockedTip,
                dialog: {
                  title: `Remove ${row.original.name}`,
                  description: `Take ${row.original.name} out of Package ${pkg.sequence}, back into stock or written off.`,
                  content: (close) => (
                    <RestockMaterialDialog
                      orderId={orderId}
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
      fmt,
      locked,
      lockedTip,
      orderId,
      pkg,
      restockDialog.open,
      updateMaterialMutation.isPending,
      updateMaterialMutation.mutate,
    ],
  );

  const itemsTable = useDataTable({
    columns: itemColumns,
    slug: `commerce-site-order-package-${pkg.id}-items`,
    label: 'item',
    query: { data: { result: pkg.items, count: pkg.items.length }, isLoading: false },
    enableRowSelection: false,
    enableSorting: false,
  });

  const materialsTable = useDataTable({
    columns: materialColumns,
    slug: `commerce-site-order-package-${pkg.id}-materials`,
    label: 'material',
    query: { data: { result: pkg.materials, count: pkg.materials.length }, isLoading: false },
    enableRowSelection: false,
    enableSorting: false,
  });

  const addMaterialButton = (
    <Button
      size="sm"
      variant="outline"
      startAdornment={<Plus className="size-4" />}
      permission={SITE_ORDERS.packages.add}
      disabled={locked}
      disabledTip={lockedTip}
      onClick={addMaterialDialog.open}
    >
      Add Material
    </Button>
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-2">
        {isSealed ? (
          <Lock className="size-4 text-muted-foreground" />
        ) : (
          <Package className="size-4 text-muted-foreground" />
        )}
        <Typography variant="h5">Package {pkg.sequence}</Typography>
        <StringCell value={pkg.label} mono className="text-xs text-muted-foreground" />
        <Badge variant={isSealed ? 'success' : 'info'}>{isSealed ? 'Sealed' : 'Open'}</Badge>
        <Badge variant="outline">{packageTypeName(pkg)}</Badge>
        <div className="ml-auto flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            className="text-destructive hover:text-destructive"
            startAdornment={<Trash2 className="size-4" />}
            permission={SITE_ORDERS.packages.delete}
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
              permission={SITE_ORDERS.packages.edit}
              disabled={!editable || reopenMutation.isPending}
              disabledTip={editable ? undefined : lockedTip}
              onClick={() => reopenMutation.mutate({ id: orderId, packageId: pkg.id })}
            >
              Reopen Package {pkg.sequence}
            </Button>
          ) : (
            <Button
              size="sm"
              startAdornment={<Lock className="size-4" />}
              permission={SITE_ORDERS.packages.edit}
              disabled={!editable || isEmpty}
              disabledTip={editable ? 'Put something in the package first' : lockedTip}
              onClick={sealDialog.open}
            >
              Seal Package {pkg.sequence}
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <DetailField label="Size" type="string" value={packageSizeText(fmt, pkg)} />
        <DetailField label="Weight" type="string" value={kg(pkg.weightGrams)} />
        <DetailField label="Volumetric Weight" type="string" value={kg(pkg.volumetricWeightGrams)} />
        <DetailField label="Charged Weight" type="string" value={kg(pkg.chargedWeightGrams)} />
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <Typography variant="overline" intent="muted">
            Items
          </Typography>
          <Typography variant="caption" intent="muted" className="tabular-nums">
            {fmt.number(packageUnits(pkg)).primary} packed
          </Typography>
        </div>
        <DataTable
          table={itemsTable}
          mode="compact"
          permission={SITE_ORDERS.packages.view}
          emptyStateConfig={{
            icon: ScanBarcode,
            title: `Nothing in Package ${pkg.sequence} yet`,
            description: 'Scan items into it from Not packed; they show here.',
          }}
        />
      </div>

      <div className="flex flex-col gap-3">
        <Typography variant="overline" intent="muted">
          Packaging Material
        </Typography>
        <DataTable
          table={materialsTable}
          mode="compact"
          permission={SITE_ORDERS.packages.view}
          toolbarActions={{ actions: addMaterialButton }}
          emptyStateConfig={{
            icon: Package,
            title: 'No packaging material',
            description: 'The item ships as it is. Add the material the package uses, such as a box or bubble wrap.',
            action: addMaterialButton,
          }}
        />
      </div>

      <Dialog
        handle={sealDialog}
        icon={Lock}
        title={`Seal Package ${pkg.sequence}`}
        description={
          pkg.packagingTypeId
            ? `${packageTypeName(pkg)}. Size prefilled from the packaging type; weigh the package and enter its weight.`
            : 'The item ships in its own packaging. Enter its weight, and its size if it has one.'
        }
        content={(close) => <SealPackageDialog orderId={orderId} pkg={pkg} onSuccess={close} onCancel={close} />}
      />
      <Dialog
        handle={addMaterialDialog}
        icon={PackagePlus}
        title="Add Material"
        description={`Packaging material for Package ${pkg.sequence}, taken out of stock now.`}
        content={(close) => <AddPackageMaterialDialog orderId={orderId} pkg={pkg} onSuccess={close} onCancel={close} />}
      />
      <Dialog
        handle={restockDialog}
        icon={restockAction?.kind === 'deletePackage' ? Trash2 : PackageMinus}
        iconVariant={restockAction?.kind === 'deletePackage' ? 'destructive' : 'default'}
        title={
          restockAction?.kind === 'deletePackage'
            ? `Delete Package ${pkg.sequence}?`
            : restockAction?.kind === 'lower'
              ? `Use Less ${restockAction.material.name}`
              : 'Take Out Material'
        }
        description={
          restockAction?.kind === 'deletePackage'
            ? `Package ${pkg.sequence} is removed from the order. Say where its packaging material goes.`
            : 'Say where the material taken out goes.'
        }
        content={(close) =>
          restockAction && (
            <RestockMaterialDialog
              orderId={orderId}
              pkg={pkg}
              action={restockAction}
              onSuccess={() => {
                close();
                if (restockAction.kind === 'deletePackage') onDeleted();
              }}
              onCancel={close}
            />
          )
        }
      />
    </div>
  );
};
