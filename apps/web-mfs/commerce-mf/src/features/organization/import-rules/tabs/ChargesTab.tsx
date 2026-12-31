import { useQueryClient } from '@tanstack/react-query';
import { ORG_IMPORT_RULES } from '@vritti/commerce-permissions/import-rules';
import { Badge } from '@vritti/quantum-ui/Badge';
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
import { useDataDialog, useDialog } from '@vritti/quantum-ui/hooks';
import { SelectFilter } from '@vritti/quantum-ui/Select';
import { countryFlag, ISOCountryFilter } from '@vritti/quantum-ui/selects/iso-country';
import { Landmark, Pencil, Plus, Trash2 } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import {
  IMPORT_CHARGES_TABLE_KEY,
  useDeleteImportCharge,
  useImportChargesTable,
} from '@/hooks/organization/import-rules';
import { IMPORT_CHARGE_KIND_LABELS, IMPORT_CHARGE_KIND_OPTIONS, type ImportCharge } from '@/schemas/import-rules';
import { AddImportChargeForm, EditImportChargeForm } from '../forms/ImportChargeForms';

// What a charge is charged on: the customs value, other charges, or both
function chargedOn(charge: ImportCharge): string {
  return [charge.onCustomsValue ? 'Customs value' : '', ...charge.baseCharges.map((base) => base.name)]
    .filter(Boolean)
    .join(' + ');
}

// The duties, import taxes and fees each country charges, in the order it works them out
export const ChargesTab: React.FC = () => {
  const queryClient = useQueryClient();
  const chargesTableQuery = useImportChargesTable();
  const addDialog = useDialog();
  const editDialog = useDataDialog<ImportCharge>();
  const deleteMutation = useDeleteImportCharge();
  const openEdit = editDialog.open;
  const deleteCharge = deleteMutation.mutateAsync;

  const columns = useMemo<ColumnDef<ImportCharge>[]>(
    () => [
      {
        accessorKey: 'countryCode',
        header: 'Country',
        cell: ({ row }) => `${countryFlag(row.original.countryCode)} ${row.original.countryCode}`,
        enableSorting: true,
      },
      {
        accessorKey: 'sequence',
        header: 'Place',
        cell: ({ row }) => <NumberCell value={row.original.sequence} />,
        enableSorting: true,
      },
      {
        accessorKey: 'name',
        header: 'Charge',
        meta: { grow: true },
        enableSorting: true,
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span>{row.original.name}</span>
            <StringCell value={row.original.code} mono className="text-xs text-muted-foreground" />
          </div>
        ),
      },
      { accessorKey: 'kind', header: 'Kind', cell: ({ row }) => IMPORT_CHARGE_KIND_LABELS[row.original.kind] },
      { id: 'base', header: 'Charged On', cell: ({ row }) => <StringCell value={chargedOn(row.original)} /> },
      {
        id: 'cost',
        header: 'In Stock Cost',
        cell: ({ row }) =>
          row.original.isRecoverable ? <Badge variant="info">Recoverable</Badge> : <Badge variant="outline">Yes</Badge>,
      },
      {
        accessorKey: 'tariffCount',
        header: 'Tariffs',
        cell: ({ row }) => <NumberCell value={row.original.tariffCount} />,
      },
      {
        accessorKey: 'isActive',
        header: 'Status',
        cell: ({ row }) =>
          row.original.isActive ? <Badge variant="success">Active</Badge> : <Badge variant="outline">Inactive</Badge>,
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
                permission: ORG_IMPORT_RULES.charges.edit,
                onClick: () => openEdit(row.original),
              },
              {
                id: 'delete',
                icon: Trash2,
                label: 'Delete',
                variant: 'destructive',
                permission: ORG_IMPORT_RULES.charges.delete,
                confirm: {
                  title: `Delete ${row.original.name}?`,
                  description:
                    'Its tariffs are deleted with it. Posted customs declarations keep what they were charged.',
                  confirmLabel: 'Delete',
                  variant: 'destructive',
                },
                onClick: () => deleteCharge(row.original.id),
              },
            ]}
          />
        ),
      },
    ],
    [openEdit, deleteCharge],
  );

  const chargesTable = useDataTable({
    columns,
    query: chargesTableQuery,
    slug: 'commerce-org-import-charges',
    label: 'charge',
    enableRowSelection: false,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: IMPORT_CHARGES_TABLE_KEY }),
  });

  const addAction = (
    <Button
      shortcut="n"
      size="sm"
      permission={ORG_IMPORT_RULES.charges.add}
      startAdornment={<Plus className="size-4" />}
      onClick={addDialog.open}
    >
      Add Charge
    </Button>
  );

  return (
    <>
      <DataTable
        table={chargesTable}
        mode="tab"
        permission={ORG_IMPORT_RULES.view}
        contextBar={<ISOCountryFilter name="countryCode" mode="context" placeholder="All countries" />}
        searchConfig={{
          columns: [
            { id: 'name', label: 'Name' },
            { id: 'code', label: 'Code' },
          ],
          searchAll: true,
        }}
        filters={[<SelectFilter key="kind" name="kind" label="Kind" multiple options={IMPORT_CHARGE_KIND_OPTIONS} />]}
        toolbarActions={{ actions: addAction }}
        emptyStateConfig={{
          icon: Landmark,
          title: 'No import charges',
          description: 'Add what a country charges on imports, first the one worked out first.',
          action: addAction,
        }}
      />
      <Dialog
        handle={addDialog}
        icon={Landmark}
        title="Add Charge"
        className="max-w-2xl"
        description="A duty, import tax or fee a country charges on goods from abroad."
        content={(close) => <AddImportChargeForm onSuccess={close} onCancel={close} />}
      />
      <Dialog
        handle={editDialog}
        icon={Pencil}
        title={(charge) => charge.name}
        className="max-w-2xl"
        description="Imports customs has not assessed yet are worked out again."
        render={(close, charge) => <EditImportChargeForm charge={charge} onSuccess={close} onCancel={close} />}
      />
    </>
  );
};
