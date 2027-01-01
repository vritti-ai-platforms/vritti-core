import { useQueryClient } from '@tanstack/react-query';
import { ORG_PROPERTIES } from '@vritti/commerce-permissions/properties';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import {
  type ColumnDef,
  DataTable,
  NumberCell,
  type RowAction,
  RowActions,
  StringCell,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import { SelectFilter } from '@vritti/quantum-ui/Select';
import { Skeleton } from '@vritti/quantum-ui/Skeleton';
import { CircleCheck, CircleSlash, ListChecks, ListOrdered, Pencil, Plus, Tags, Trash2 } from 'lucide-react';
import { Suspense, useMemo } from 'react';
import {
  PROPERTIES_TABLE_KEY,
  useDeleteProperty,
  usePropertiesTable,
  useSetPropertyActive,
} from '@/hooks/organization/properties';
import {
  PROPERTY_TYPE_LABELS,
  PROPERTY_TYPE_OPTIONS,
  type PropertyTableRow,
  PropertyTypeValues,
} from '@/schemas/properties';
import { AddPropertyDialog } from './forms/AddPropertyDialog';
import { EditPropertyDialog } from './forms/EditPropertyDialog';
import { PropertyAllowedNumbersDialog } from './forms/PropertyAllowedNumbersDialog';
import { PropertyListValuesDialog } from './forms/PropertyListValuesDialog';
import { PropertiesActivity } from './PropertiesActivity';

const STATUS_OPTIONS = [
  { value: 'true', label: 'Active' },
  { value: 'false', label: 'Inactive' },
];

const dialogSkeleton = <Skeleton className="h-48 w-full" />;

// Names what still uses a property, for the delete action's disabled tip
function usageText(property: PropertyTableRow): string {
  const parts = [
    property.categoryCount > 0 ? pluralize('category', property.categoryCount, true) : null,
    property.offeringCount > 0 ? pluralize('offering', property.offeringCount, true) : null,
  ].filter(Boolean);
  return parts.length > 0
    ? `Used by ${parts.join(' and ')}. Take it off them first, or deactivate it.`
    : 'Offerings hold values of it. Clear them first, or deactivate it.';
}

export const PropertiesPage = () => {
  const queryClient = useQueryClient();
  const propertiesTableQuery = usePropertiesTable();
  const addDialog = useDialog();
  const deleteMutation = useDeleteProperty();
  const setActiveMutation = useSetPropertyActive();

  const columns = useMemo<ColumnDef<PropertyTableRow>[]>(
    () => [
      { accessorKey: 'name', header: 'Name', enableSorting: true },
      {
        accessorKey: 'code',
        header: 'Code',
        cell: ({ row }) => <StringCell value={row.original.code} mono />,
        enableSorting: true,
      },
      {
        accessorKey: 'type',
        header: 'Type',
        cell: ({ row }) => (
          <span className="inline-flex flex-wrap items-center gap-1">
            <Badge variant="outline">{PROPERTY_TYPE_LABELS[row.original.type]}</Badge>
            {row.original.measureName !== null && <Badge variant="secondary">{row.original.measureName}</Badge>}
            {row.original.isMultiValued && <Badge variant="secondary">Several values</Badge>}
          </span>
        ),
        enableSorting: true,
      },
      {
        accessorKey: 'valueCount',
        header: 'Values',
        cell: ({ row }) => <NumberCell value={row.original.valueCount + row.original.allowedNumberCount} />,
        enableSorting: false,
      },
      {
        accessorKey: 'categoryCount',
        header: 'Categories',
        cell: ({ row }) => <NumberCell value={row.original.categoryCount} />,
        enableSorting: false,
      },
      {
        accessorKey: 'offeringCount',
        header: 'Offerings',
        cell: ({ row }) => <NumberCell value={row.original.offeringCount} />,
        enableSorting: false,
      },
      {
        accessorKey: 'isActive',
        header: 'Status',
        cell: ({ row }) =>
          row.original.isActive ? <Badge variant="success">Active</Badge> : <Badge variant="outline">Inactive</Badge>,
        enableSorting: true,
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => {
          const property = row.original;
          const isList = property.type === PropertyTypeValues.VALUE_LIST;
          const actions: RowAction[] = [
            {
              id: 'edit',
              icon: Pencil,
              label: 'Edit',
              permission: ORG_PROPERTIES.edit,
              dialog: {
                title: 'Edit Property',
                description: 'The code, type and unit group are fixed.',
                content: (close) => (
                  <Suspense fallback={dialogSkeleton}>
                    <EditPropertyDialog propertyId={property.id} onSuccess={close} onCancel={close} />
                  </Suspense>
                ),
              },
            },
            {
              id: 'values',
              icon: ListChecks,
              label: 'Edit Values',
              permission: ORG_PROPERTIES.edit,
              disabled: !isList,
              disabledTip: 'Only a value list has values to manage. Other values are entered on each offering.',
              dialog: {
                title: `${property.name} Values`,
                description: 'Renaming a value changes it on every offering. A value in use cannot be removed.',
                className: 'max-w-2xl',
                content: (close) => (
                  <Suspense fallback={dialogSkeleton}>
                    <PropertyListValuesDialog propertyId={property.id} onSuccess={close} onCancel={close} />
                  </Suspense>
                ),
              },
            },
            {
              id: 'numbers',
              icon: ListOrdered,
              label: 'Edit Numbers',
              permission: ORG_PROPERTIES.edit,
              disabled: property.type !== PropertyTypeValues.NUMBER,
              disabledTip: 'Only a number property offers numbers to pick from.',
              dialog: {
                title: `${property.name} Numbers`,
                description:
                  'The numbers offerings pick from. Each offering keeps its own copy, so a change here changes none of them.',
                className: 'max-w-2xl',
                content: (close) => (
                  <Suspense fallback={dialogSkeleton}>
                    <PropertyAllowedNumbersDialog propertyId={property.id} onSuccess={close} onCancel={close} />
                  </Suspense>
                ),
              },
            },
            {
              id: 'toggle',
              icon: property.isActive ? CircleSlash : CircleCheck,
              label: property.isActive ? 'Deactivate' : 'Activate',
              permission: ORG_PROPERTIES.toggle,
              onClick: () => setActiveMutation.mutateAsync({ id: property.id, isActive: !property.isActive }),
            },
            {
              id: 'delete',
              icon: Trash2,
              label: 'Delete',
              variant: 'destructive',
              permission: ORG_PROPERTIES.delete,
              disabled: !property.canDelete,
              disabledTip: usageText(property),
              confirm: {
                title: `Delete "${property.name}"?`,
                description: `The property ${property.name} and its values will be permanently removed. This action cannot be undone.`,
                confirmLabel: 'Delete',
                variant: 'destructive',
              },
              onClick: () => deleteMutation.mutateAsync(property.id),
            },
          ];
          return <RowActions actions={actions} />;
        },
        enableSorting: false,
        enableHiding: false,
      },
    ],
    [deleteMutation.mutateAsync, setActiveMutation.mutateAsync],
  );

  const propertiesTable = useDataTable({
    columns,
    slug: 'commerce-org-properties',
    label: 'property',
    query: propertiesTableQuery,
    enableRowSelection: false,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: PROPERTIES_TABLE_KEY }),
  });

  const addButton = (
    <Button
      size="sm"
      startAdornment={<Plus className="size-4" />}
      onClick={addDialog.open}
      permission={ORG_PROPERTIES.add}
    >
      Add Property
    </Button>
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Properties"
        description="What describes your products, defined once: sizes, brands, weights and more. Categories and offerings pick from here."
        activity={{
          title: 'Properties Activity',
          description: 'Who added, changed and deleted properties and their values',
          permission: ORG_PROPERTIES.activity.view,
          content: <PropertiesActivity />,
        }}
      />

      <DataTable
        table={propertiesTable}
        permission={ORG_PROPERTIES.view}
        contextBar={
          <>
            <SelectFilter
              name="type"
              label="Type"
              options={PROPERTY_TYPE_OPTIONS}
              multiple
              placeholder="All"
              mode="context"
            />
            <SelectFilter name="isActive" label="Status" options={STATUS_OPTIONS} placeholder="All" mode="context" />
          </>
        }
        searchConfig={{
          columns: [
            { id: 'name', label: 'Name' },
            { id: 'code', label: 'Code' },
          ],
          searchAll: true,
        }}
        toolbarActions={{ actions: addButton }}
        emptyStateConfig={{
          icon: Tags,
          title: 'No properties',
          description: 'Add a property, such as Size, Brand or Weight, to describe your products.',
          action: addButton,
        }}
      />

      <Dialog
        handle={addDialog}
        icon={Tags}
        title="Add Property"
        description="Defined once for the organization and picked by categories and offerings."
        className="max-w-2xl"
        content={(close) => <AddPropertyDialog onSuccess={close} onCancel={close} />}
      />
    </div>
  );
};
