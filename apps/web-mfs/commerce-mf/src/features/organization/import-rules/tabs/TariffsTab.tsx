import { useQueryClient } from '@tanstack/react-query';
import { ORG_IMPORT_RULES } from '@vritti/commerce-permissions/import-rules';
import { Button } from '@vritti/quantum-ui/Button';
import {
  type ColumnDef,
  DataTable,
  DateCell,
  RowActions,
  StringCell,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDataDialog, useDialog, useFormatters } from '@vritti/quantum-ui/hooks';
import { countryFlag, ISOCountryFilter } from '@vritti/quantum-ui/selects/iso-country';
import { Pencil, Percent, Plus, Trash2 } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import {
  IMPORT_TARIFFS_TABLE_KEY,
  useDeleteImportTariff,
  useImportTariffsTable,
} from '@/hooks/organization/import-rules';
import { type ImportTariff, type ImportTariffCalculation, ImportTariffCalculationValues } from '@/schemas/import-rules';
import { ImportChargeFilter } from '@/selectors/import-charge';
import { AddImportTariffForm, EditImportTariffForm } from '../forms/ImportTariffForms';

const JOINED_BY: Partial<Record<ImportTariffCalculation, string>> = {
  [ImportTariffCalculationValues.PERCENT_PLUS_PER_QUANTITY]: ' + ',
  [ImportTariffCalculationValues.HIGHER_OF_BOTH]: ' or, if higher, ',
  [ImportTariffCalculationValues.LOWER_OF_BOTH]: ' or, if lower, ',
};

// What each charge comes to for which goods, from which day on
export const TariffsTab: React.FC = () => {
  const queryClient = useQueryClient();
  const fmt = useFormatters();
  const tariffsTableQuery = useImportTariffsTable();
  const addDialog = useDialog();
  const editDialog = useDataDialog<ImportTariff>();
  const deleteMutation = useDeleteImportTariff();
  const openEdit = editDialog.open;
  const deleteTariff = deleteMutation.mutateAsync;

  const columns = useMemo<ColumnDef<ImportTariff>[]>(() => {
    const rateOf = (tariff: ImportTariff) =>
      [
        tariff.percent === null ? '' : `${fmt.number(tariff.percent).primary}%`,
        tariff.amount === null ? '' : `${fmt.currency(tariff.amount).primary} per ${tariff.uomSymbol}`,
      ]
        .filter(Boolean)
        .join(JOINED_BY[tariff.calculation]);
    return [
      {
        accessorKey: 'countryCode',
        header: 'Country',
        cell: ({ row }) => `${countryFlag(row.original.countryCode)} ${row.original.countryCode}`,
        enableSorting: true,
      },
      { accessorKey: 'chargeName', header: 'Charge', enableSorting: true, meta: { grow: true } },
      {
        accessorKey: 'commodityCode',
        header: 'Commodity Code',
        enableSorting: true,
        cell: ({ row }) =>
          row.original.commodityCode === null ? (
            'Every code'
          ) : (
            <span>
              <StringCell value={row.original.commodityCode} mono className="inline" />
              <span className="text-muted-foreground">…</span>
            </span>
          ),
      },
      {
        accessorKey: 'originCountryCode',
        header: 'From',
        cell: ({ row }) =>
          row.original.originCountryCode === null
            ? 'Anywhere'
            : `${countryFlag(row.original.originCountryCode)} ${row.original.originCountryCode}`,
      },
      { id: 'rate', header: 'Rate', cell: ({ row }) => <StringCell value={rateOf(row.original)} /> },
      {
        accessorKey: 'validFrom',
        header: 'Valid From',
        cell: ({ row }) => <DateCell value={row.original.validFrom} />,
        enableSorting: true,
      },
      { accessorKey: 'validTo', header: 'Valid To', cell: ({ row }) => <DateCell value={row.original.validTo} /> },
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
                permission: ORG_IMPORT_RULES.tariffs.edit,
                onClick: () => openEdit(row.original),
              },
              {
                id: 'delete',
                icon: Trash2,
                label: 'Delete',
                variant: 'destructive',
                permission: ORG_IMPORT_RULES.tariffs.delete,
                confirm: {
                  title: `Delete this ${row.original.chargeName} tariff?`,
                  description: 'Imports customs has not assessed yet are worked out without it.',
                  confirmLabel: 'Delete',
                  variant: 'destructive',
                },
                onClick: () => deleteTariff(row.original.id),
              },
            ]}
          />
        ),
      },
    ];
  }, [fmt, openEdit, deleteTariff]);

  const tariffsTable = useDataTable({
    columns,
    query: tariffsTableQuery,
    slug: 'commerce-org-import-tariffs',
    label: 'tariff',
    enableRowSelection: false,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: IMPORT_TARIFFS_TABLE_KEY }),
  });

  const addAction = (
    <Button
      shortcut="n"
      size="sm"
      permission={ORG_IMPORT_RULES.tariffs.add}
      startAdornment={<Plus className="size-4" />}
      onClick={addDialog.open}
    >
      Add Tariff
    </Button>
  );

  return (
    <>
      <DataTable
        table={tariffsTable}
        mode="tab"
        permission={ORG_IMPORT_RULES.tariffs.view}
        contextBar={<ISOCountryFilter name="countryCode" mode="context" placeholder="All countries" />}
        searchConfig={{
          columns: [
            { id: 'commodityCode', label: 'Commodity Code' },
            { id: 'chargeName', label: 'Charge' },
          ],
          searchAll: true,
        }}
        filters={[
          <ImportChargeFilter key="chargeId" />,
          <ISOCountryFilter key="originCountryCode" name="originCountryCode" label="From" />,
        ]}
        toolbarActions={{ actions: addAction }}
        emptyStateConfig={{
          icon: Percent,
          title: 'No tariffs',
          description: 'Add an import charge first, then what it comes to for the goods you import.',
          action: addAction,
        }}
      />
      <Dialog
        handle={addDialog}
        icon={Percent}
        title="Add Tariff"
        className="max-w-2xl"
        description="The tariff with the longest matching commodity code applies, then one for the country the goods are from."
        content={(close) => <AddImportTariffForm onSuccess={close} onCancel={close} />}
      />
      <Dialog
        handle={editDialog}
        icon={Pencil}
        title={(tariff) => `${tariff.chargeName} Tariff`}
        className="max-w-2xl"
        description="Corrects this tariff. To change the rate from a later day, add a new one."
        render={(close, tariff) => <EditImportTariffForm tariff={tariff} onSuccess={close} onCancel={close} />}
      />
    </>
  );
};
