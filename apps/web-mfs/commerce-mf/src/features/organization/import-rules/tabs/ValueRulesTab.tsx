import { useQueryClient } from '@tanstack/react-query';
import { ORG_IMPORT_RULES } from '@vritti/commerce-permissions/import-rules';
import { Button } from '@vritti/quantum-ui/Button';
import { type ColumnDef, DataTable, RowActions, useDataTable } from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDataDialog, useDialog, useFormatters } from '@vritti/quantum-ui/hooks';
import { countryFlag } from '@vritti/quantum-ui/selects/iso-country';
import { Pencil, Plus, Scale, Trash2 } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import {
  IMPORT_VALUE_RULES_TABLE_KEY,
  useDeleteImportValueRule,
  useImportValueRulesTable,
} from '@/hooks/organization/import-rules';
import type { ImportValueRule } from '@/schemas/import-rules';
import { AddImportValueRuleForm, EditImportValueRuleForm } from '../forms/ImportValueRuleForms';

// What each country counts in the value it charges import duty on
export const ValueRulesTab: React.FC = () => {
  const queryClient = useQueryClient();
  const fmt = useFormatters();
  const valueRulesTableQuery = useImportValueRulesTable();
  const addDialog = useDialog();
  const editDialog = useDataDialog<ImportValueRule>();
  const deleteMutation = useDeleteImportValueRule();
  const openEdit = editDialog.open;
  const deleteRule = deleteMutation.mutateAsync;

  const columns = useMemo<ColumnDef<ImportValueRule>[]>(() => {
    const counted = (isIncluded: boolean, assumedPercent: number | null) => (
      <div className="flex flex-col">
        <span>{isIncluded ? 'Counted' : 'Not counted'}</span>
        {assumedPercent !== null && (
          <span className="text-xs text-muted-foreground">
            {fmt.number(assumedPercent).primary}% of the goods when not known
          </span>
        )}
      </div>
    );
    return [
      {
        accessorKey: 'countryCode',
        header: 'Country',
        cell: ({ row }) => `${countryFlag(row.original.countryCode)} ${row.original.countryCode}`,
        enableSorting: true,
      },
      {
        id: 'freight',
        header: 'Freight',
        cell: ({ row }) => counted(row.original.includesFreight, row.original.assumedFreightPercent),
      },
      {
        id: 'insurance',
        header: 'Insurance',
        cell: ({ row }) => counted(row.original.includesInsurance, row.original.assumedInsurancePercent),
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
                permission: ORG_IMPORT_RULES.customsValue.edit,
                onClick: () => openEdit(row.original),
              },
              {
                id: 'delete',
                icon: Trash2,
                label: 'Delete',
                variant: 'destructive',
                permission: ORG_IMPORT_RULES.customsValue.delete,
                confirm: {
                  title: `Delete the rule of ${row.original.countryCode}?`,
                  description: 'The duty of imports into this country is then not known until it has a rule again.',
                  confirmLabel: 'Delete',
                  variant: 'destructive',
                },
                onClick: () => deleteRule(row.original.id),
              },
            ]}
          />
        ),
      },
    ];
  }, [fmt, openEdit, deleteRule]);

  const valueRulesTable = useDataTable({
    columns,
    query: valueRulesTableQuery,
    slug: 'commerce-org-import-value-rules',
    label: 'rule',
    enableRowSelection: false,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: IMPORT_VALUE_RULES_TABLE_KEY }),
  });

  const addAction = (
    <Button
      shortcut="n"
      size="sm"
      permission={ORG_IMPORT_RULES.customsValue.add}
      startAdornment={<Plus className="size-4" />}
      onClick={addDialog.open}
    >
      Add Rule
    </Button>
  );

  return (
    <>
      <DataTable
        table={valueRulesTable}
        mode="tab"
        permission={ORG_IMPORT_RULES.customsValue.view}
        toolbarActions={{ actions: addAction }}
        emptyStateConfig={{
          icon: Scale,
          title: 'No customs value rules',
          description: 'Say whether each country you import into charges duty on freight and insurance too.',
          action: addAction,
        }}
      />
      <Dialog
        handle={addDialog}
        icon={Scale}
        title="Add Customs Value Rule"
        description="What a country counts in the value it charges duty on, besides the goods."
        content={(close) => <AddImportValueRuleForm onSuccess={close} onCancel={close} />}
      />
      <Dialog
        handle={editDialog}
        icon={Pencil}
        title={(rule) => `Customs Value in ${rule.countryCode}`}
        description="Imports customs has not assessed yet are worked out again."
        render={(close, rule) => <EditImportValueRuleForm rule={rule} onSuccess={close} onCancel={close} />}
      />
    </>
  );
};
