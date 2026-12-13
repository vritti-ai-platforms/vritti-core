import { useQueryClient } from '@tanstack/react-query';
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
import { useConfirm, useDataDialog, useDialog } from '@vritti/quantum-ui/hooks';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import { SelectFilter } from '@vritti/quantum-ui/Select';
import { StatusSwitch } from '@vritti/quantum-ui/StatusSwitch';
import { buildSlug } from '@vritti/quantum-ui/slug';
import { Tooltip } from '@vritti/quantum-ui/Tooltip';
import { ValueFilter } from '@vritti/quantum-ui/ValueFilter';
import {
  Boxes,
  CircleCheck,
  CircleSlash,
  Eye,
  Lock,
  Plus,
  Receipt,
  Sparkles,
  SwatchBook,
  Tags,
  Trash2,
  Undo2,
} from 'lucide-react';
import type React from 'react';
import { useCallback, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { FULFILMENT_TYPE_META, type OfferingData, type OfferingVariantData } from '@/schemas/offerings';
import { facetFilters } from '../../components/facetFilters';
import { BulkSetVariantsTaxClassDialog } from '../../forms/SetTaxClassDialog';
import type {
  OfferingPermissions,
  UseBulkClearOfferingVariantsTaxClass,
  UseBulkDeleteOfferingVariants,
  UseBulkSetOfferingVariantsAttribute,
  UseBulkSetOfferingVariantsTaxClass,
  UseCreateOfferingVariant,
  UseDeleteOfferingVariant,
  UseMarkOfferingVariantsActive,
  UseMarkOfferingVariantsInactive,
  UseOfferingAttributes,
  UseOfferingDimensions,
  UseOfferingVariantsTable,
  UseUpdateOfferingVariant,
} from '../../types';
import { AddVariantDialog } from './forms/AddVariantDialog';
import { BulkSetVariantsAttributeDialog } from './forms/BulkSetVariantsAttributeDialog';

interface VariantsTabProps {
  useOfferingVariantsTable: UseOfferingVariantsTable;
  useOfferingDimensions: UseOfferingDimensions;
  useOfferingAttributes: UseOfferingAttributes;
  useCreateOfferingVariant: UseCreateOfferingVariant;
  useDelete: UseDeleteOfferingVariant;
  useBulkDelete: UseBulkDeleteOfferingVariants;
  useUpdate: UseUpdateOfferingVariant;
  useMarkActive: UseMarkOfferingVariantsActive;
  useMarkInactive: UseMarkOfferingVariantsInactive;
  useBulkSetTaxClass: UseBulkSetOfferingVariantsTaxClass;
  useBulkClearTaxClass: UseBulkClearOfferingVariantsTaxClass;
  useBulkSetAttribute: UseBulkSetOfferingVariantsAttribute;
  tableKey: readonly unknown[];
  tableSlug: string;
  exportEndpoint: string;
  permissions: OfferingPermissions;
  offering: OfferingData;
}

export const VariantsTab: React.FC<VariantsTabProps> = ({
  permissions,
  offering,
  useOfferingVariantsTable,
  useOfferingDimensions,
  useOfferingAttributes,
  useCreateOfferingVariant,
  useDelete,
  useBulkDelete,
  useUpdate,
  useMarkActive,
  useMarkInactive,
  useBulkSetTaxClass,
  useBulkClearTaxClass,
  useBulkSetAttribute,
  tableKey,
  tableSlug,
  exportEndpoint,
}) => {
  const queryClient = useQueryClient();
  const { tab } = useParams();

  // A bare detail URL has no tab segment to climb out of, so the `..` is conditional
  const navigate = useNavigate();
  const goTo = useCallback(
    (target: string) => navigate(tab ? `../${target}` : target, { relative: 'path' }),
    [navigate, tab],
  );
  // Lands on the overview tab rather than the bare detail URL, which renders no tab at all
  const goToVariant = useCallback(
    (variant: { code: string; id: string }) => goTo(`variants/${buildSlug(variant.code, variant.id)}`),
    [goTo],
  );
  const offeringVariantsTableQuery = useOfferingVariantsTable(offering.id);
  const { data: dimensions = [] } = useOfferingDimensions(offering.id);
  const { data: attributes = [] } = useOfferingAttributes(offering.id);
  const addDialog = useDialog();
  const confirm = useConfirm();
  const deleteMutation = useDelete();
  const bulkDeleteMutation = useBulkDelete();
  const setStatusMutation = useUpdate();
  const markActiveMutation = useMarkActive();
  const markInactiveMutation = useMarkInactive();
  // Each opens for the selection as it is then, so closing the selection bar cannot strand it; the attribute dialog
  // takes the rows themselves, reading what they already carry to seed its ticks
  const taxClassDialog = useDataDialog<string[]>();
  const attributeDialog = useDataDialog<OfferingVariantData[]>();
  const clearTaxClassMutation = useBulkClearTaxClass();

  const meta = FULFILMENT_TYPE_META[offering.fulfilmentType];

  const columns = useMemo<ColumnDef<OfferingVariantData>[]>(
    () => [
      getSelectionColumn<OfferingVariantData>(),
      {
        accessorKey: 'code',
        header: 'Code',
        cell: ({ row }) => <StringCell value={row.original.code} mono />,
        enableSorting: true,
      },
      {
        id: 'combination',
        header: 'Combination',
        cell: ({ row }) => (
          <span className="text-muted-foreground">{row.original.values.map((value) => value.value).join(' · ')}</span>
        ),
        enableSorting: false,
      },
      {
        accessorKey: 'salesUomName',
        header: 'Sold in',
        cell: ({ row }) => <StringCell value={row.original.salesUomName} />,
        enableSorting: false,
      },
      {
        accessorKey: 'bomLineCount',
        header: 'Bill of materials',
        cell: ({ row }) =>
          row.original.bomLineCount > 0 ? (
            <Badge variant="success">{pluralize('component', row.original.bomLineCount, true)}</Badge>
          ) : (
            <Badge variant={meta.minBomLines === 0 ? 'secondary' : 'warning'}>
              {meta.minBomLines === 0 ? 'not required' : 'needed'}
            </Badge>
          ),
        enableSorting: false,
      },
      {
        accessorKey: 'taxClassName',
        header: 'Tax Class',
        size: 200,
        cell: ({ row }) => (
          <StringCell
            value={
              <span className="inline-flex max-w-full items-center gap-1.5 align-middle">
                <span className="truncate">{row.original.taxClassName}</span>
                {/* A lock rather than an "Override" badge — the name already fills a fixed column,
                    and following the offering is the norm worth no space at all */}
                {row.original.isTaxClassOverridden && (
                  <Tooltip content="Pinned to this variant — the offering's tax class no longer applies">
                    <Lock className="size-3 shrink-0 text-muted-foreground" />
                  </Tooltip>
                )}
              </span>
            }
          />
        ),
        enableSorting: false,
      },
      {
        accessorKey: 'isActive',
        header: () => <div className="text-center">Status</div>,
        cell: ({ row }) => (
          <div className="flex justify-center">
            <StatusSwitch
              checked={row.original.isActive}
              permission={permissions.variants.edit}
              disabled={!row.original.isOfferingActive || !row.original.canMarkActive}
              isLoading={setStatusMutation.isPending}
              disabledTip={
                row.original.isOfferingActive
                  ? `A ${meta.label.toLowerCase()} variant needs its bill of materials first.`
                  : 'This offering is deactivated, so none of its variants are available. Activate the offering first.'
              }
              onCheckedChange={(isActive) => setStatusMutation.mutate({ id: row.original.id, data: { isActive } })}
              ariaLabel={`Mark ${row.original.code} active`}
            />
          </div>
        ),
        enableSorting: false,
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
                onClick: () => goToVariant(row.original),
              },
              {
                id: 'delete',
                icon: Trash2,
                label: 'Delete',
                variant: 'destructive',
                hidden: !offering.canEdit,
                disabled: !row.original.canDelete,
                permission: permissions.variants.delete,
                confirm: {
                  title: `Delete "${row.original.code}"?`,
                  description: 'The variant and its bill of materials will be permanently removed.',
                  confirmLabel: 'Delete',
                  variant: 'destructive',
                },
                onClick: () => deleteMutation.mutateAsync(row.original.id),
              },
            ]}
          />
        ),
        enableSorting: false,
        enableHiding: false,
      },
    ],
    [
      goToVariant,
      meta,
      offering,
      permissions.variants.delete,
      permissions.variants.edit,
      setStatusMutation,
      deleteMutation.mutateAsync,
    ],
  );

  const offeringVariantsTable = useDataTable({
    columns,
    query: offeringVariantsTableQuery,
    slug: tableSlug,
    label: 'variant',
    enableRowSelection: offering.canEdit,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: tableKey }),
  });
  const { table } = offeringVariantsTable;

  const resetSelection = { onSuccess: () => table.resetRowSelection() };

  return (
    <>
      <DataTable
        table={offeringVariantsTable}
        mode="tab"
        permission={permissions.variants.view}
        selectActions={(rows) => {
          const offeringOff = rows.length > 0 && !rows[0].original.isOfferingActive;
          const blocked = offeringOff ? rows.length : rows.filter((row) => !row.original.canMarkActive).length;
          const ids = rows.map((row) => row.original.id);
          const undeletable = rows.filter((row) => !row.original.canDelete).length;
          return (
            <>
              <Button
                size="sm"
                variant="outline"
                permission={permissions.variants.edit}
                startAdornment={<CircleCheck className="size-4" />}
                isLoading={markActiveMutation.isPending}
                disabled={blocked > 0}
                disabledTip={
                  offeringOff
                    ? 'This offering is deactivated, so none of its variants are available. Activate the offering first.'
                    : `${pluralize('variant', blocked, true)} in this selection still need a bill of materials.`
                }
                onClick={() =>
                  markActiveMutation.mutate(
                    { offeringId: offering.id, ids: rows.map((row) => row.original.id) },
                    resetSelection,
                  )
                }
              >
                Mark Active
              </Button>
              <Button
                size="sm"
                variant="outline"
                permission={permissions.variants.edit}
                startAdornment={<CircleSlash className="size-4" />}
                isLoading={markInactiveMutation.isPending}
                onClick={() =>
                  markInactiveMutation.mutate(
                    { offeringId: offering.id, ids: rows.map((row) => row.original.id) },
                    resetSelection,
                  )
                }
              >
                Mark Inactive
              </Button>
              <Button
                size="sm"
                variant="outline"
                permission={permissions.variants.setTaxClass}
                startAdornment={<Receipt className="size-4" />}
                disabled={!offering.canEdit}
                disabledTip="This offering belongs to a wider scope."
                onClick={() => taxClassDialog.open(rows.map((row) => row.original.id))}
              >
                Override Tax Class
              </Button>
              <Button
                size="sm"
                variant="outline"
                permission={permissions.variants.setAttributes}
                startAdornment={<Tags className="size-4" />}
                disabled={!offering.canEdit || attributes.length === 0}
                disabledTip={
                  offering.canEdit
                    ? 'This product has no attributes yet. Add one on the Attributes tab.'
                    : 'This offering belongs to a wider scope.'
                }
                onClick={() => attributeDialog.open(rows.map((row) => row.original))}
              >
                Set Attribute
              </Button>
              <Button
                size="sm"
                variant="outline"
                permission={permissions.variants.setTaxClass}
                startAdornment={<Undo2 className="size-4" />}
                isLoading={clearTaxClassMutation.isPending}
                disabled={!offering.canEdit || !rows.some((row) => row.original.isTaxClassOverridden)}
                disabledTip={
                  offering.canEdit
                    ? 'None of the selected variants override the tax class.'
                    : 'This offering belongs to a wider scope.'
                }
                onClick={() =>
                  clearTaxClassMutation.mutate(
                    { offeringId: offering.id, ids: rows.map((row) => row.original.id) },
                    { onSuccess: () => table.resetRowSelection() },
                  )
                }
              >
                Remove Override
              </Button>
              <Button
                size="sm"
                variant="destructive"
                permission={permissions.variants.delete}
                startAdornment={<Trash2 className="size-4" />}
                isLoading={bulkDeleteMutation.isPending}
                disabled={undeletable > 0}
                disabledTip={`${pluralize('selected variant', undeletable, true)} can't be removed — a checkout still waiting to become an order holds them.`}
                onClick={() => {
                  void confirm({
                    title: `Remove ${pluralize('variant', ids.length, true)}?`,
                    description:
                      'They and their bills of materials are permanently removed in one go. Orders already placed keep their own copy.',
                    confirmLabel: 'Remove',
                    variant: 'destructive',
                    onConfirm: () => bulkDeleteMutation.mutateAsync({ offeringId: offering.id, ids }, resetSelection),
                  });
                }}
              >
                Remove
              </Button>
            </>
          );
        }}
        searchConfig={{
          columns: [
            { id: 'code', label: 'Code' },
            { id: 'externalSku', label: 'External Code' },
          ],
          searchAll: true,
        }}
        filters={[
          ...facetFilters('dimension', dimensions),
          ...facetFilters('attribute', attributes),
          <ValueFilter key="bomLineCount" name="bomLineCount" label="Bill of Materials" fieldType="number" />,
          <SelectFilter
            key="isTaxClassOverridden"
            name="isTaxClassOverridden"
            label="Tax Class"
            options={[
              { label: 'Overridden', value: 'true' },
              { label: 'Follows offering', value: 'false' },
            ]}
          />,
          <SelectFilter
            key="isActive"
            name="isActive"
            label="Status"
            options={[
              { label: 'Active', value: 'true' },
              { label: 'Inactive', value: 'false' },
            ]}
          />,
        ]}
        toolbarActions={{
          actions: (
            <div className="flex gap-2">
              <Button
                shortcut="n"
                size="sm"
                variant="outline"
                startAdornment={<Plus className="size-4" />}
                onClick={addDialog.open}
                disabled={dimensions.length === 0}
                permission={permissions.variants.add}
              >
                Add Variant
              </Button>
              <Button
                size="sm"
                startAdornment={<Sparkles className="size-4" />}
                onClick={() => goTo('variants/generate')}
                permission={permissions.variants.add}
              >
                Generate Variants
              </Button>
            </div>
          ),
        }}
        importExport={{
          columns: [
            { key: 'code', label: 'Code' },
            { key: 'externalSku', label: 'External Code' },
            { key: 'name', label: 'Name' },
            { key: 'salesUomName', label: 'Sales UOM' },
            { key: 'taxClassName', label: 'Tax Class' },
            { key: 'fulfilmentType', label: 'Fulfilment' },
            { key: 'bomLineCount', label: 'BOM Lines' },
            { key: 'isActive', label: 'Status' },
          ],
          exportEndpoint,
          exportPermission: permissions.variants.export,
          filename: `${offering.code}-variants`,
        }}
        emptyStateConfig={{
          icon: Boxes,
          title: 'No variants yet',
          description:
            offering.dimensionCount === 0
              ? 'Add a dimension first — variants are combinations of dimension values.'
              : 'Generate variants from the combinations of your dimension values.',
          action:
            offering.dimensionCount === 0 ? (
              <Button
                variant="outline"
                onClick={() => goTo('dimensions')}
                startAdornment={<SwatchBook className="size-4" />}
                permission={permissions.dimensions.view}
              >
                Go to Dimensions
              </Button>
            ) : undefined,
        }}
      />

      <Dialog
        handle={addDialog}
        icon={Boxes}
        title="Add Variant"
        description="One combination, added by hand. Its Code is derived exactly as generation would."
        content={(close) => (
          <AddVariantDialog
            offering={offering}
            dimensions={dimensions}
            useCreate={useCreateOfferingVariant}
            onSuccess={close}
            onCancel={close}
          />
        )}
      />

      <Dialog
        handle={attributeDialog}
        icon={Tags}
        title="Set Attribute"
        description="One attribute across the selection. Its values are replaced; the others are left alone."
        render={(close, variants) => (
          <BulkSetVariantsAttributeDialog
            useSet={useBulkSetAttribute}
            offeringId={offering.id}
            attributes={attributes}
            variants={variants}
            onSuccess={() => {
              table.resetRowSelection();
              close();
            }}
            onCancel={close}
          />
        )}
      />

      <Dialog
        handle={taxClassDialog}
        icon={Receipt}
        title="Override Tax Class"
        description="Pins one tax class on every selected variant."
        render={(close, variantIds) => (
          <BulkSetVariantsTaxClassDialog
            useSet={useBulkSetTaxClass}
            offeringId={offering.id}
            variantIds={variantIds}
            onSuccess={() => {
              table.resetRowSelection();
              close();
            }}
            onCancel={close}
          />
        )}
      />
    </>
  );
};
