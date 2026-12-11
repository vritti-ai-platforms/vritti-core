import { useQueryClient } from '@tanstack/react-query';
import { SITE_INVENTORY_ITEMS } from '@vritti/commerce-permissions/inventory-items';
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
import { useConfirm, useDialog } from '@vritti/quantum-ui/hooks';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import { SelectFilter } from '@vritti/quantum-ui/Select';
import { ListChecks, Pencil, Plus, Trash2 } from 'lucide-react';
import type React from 'react';
import { useCallback, useMemo, useState } from 'react';
import { SourcingRuleBadge, SourcingRuleValidityCell } from '@/components/sourcing-rules/SourcingRuleCells';
import {
  INVENTORY_ITEM_SOURCING_RULES_KEY,
  useDeleteSourcingRules,
  useSourcingRulesTable,
} from '@/hooks/site/inventory-items';
import {
  type ItemSourcingRuleTableRow,
  SOURCING_RULE_KIND_LABELS,
  SOURCING_RULE_VALIDITY_LABELS,
  SourcingRuleKindValues,
  SourcingRuleValidityValues,
} from '@/schemas/sourcing-rules';
import { AddSourcingRulesDialog } from './forms/AddSourcingRulesDialog';
import { EditSourcingRulesDialog } from './forms/EditSourcingRulesDialog';

const RULE_OPTIONS = Object.values(SourcingRuleKindValues).map((rule) => ({
  value: rule,
  label: SOURCING_RULE_KIND_LABELS[rule],
}));
const VALIDITY_OPTIONS = Object.values(SourcingRuleValidityValues).map((validity) => ({
  value: validity,
  label: SOURCING_RULE_VALIDITY_LABELS[validity],
}));

interface SourcingRulesTabProps {
  inventoryItemId: string;
  inventoryItemName: string;
}

// Lists which suppliers the site may, should or must not buy the item from, each rule read as in force or not today
export const SourcingRulesTab: React.FC<SourcingRulesTabProps> = ({ inventoryItemId, inventoryItemName }) => {
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const addDialog = useDialog();
  const editDialog = useDialog();
  const [editing, setEditing] = useState<{ rules: ItemSourcingRuleTableRow[]; clear?: () => void }>();
  const rulesQuery = useSourcingRulesTable(inventoryItemId);
  const deleteMutation = useDeleteSourcingRules(inventoryItemId);

  const openEditDialog = editDialog.open;
  const openEdit = useCallback(
    (rules: ItemSourcingRuleTableRow[], clear?: () => void) => {
      setEditing({ rules, clear });
      openEditDialog();
    },
    [openEditDialog],
  );

  const columns = useMemo<ColumnDef<ItemSourcingRuleTableRow>[]>(
    () => [
      getSelectionColumn<ItemSourcingRuleTableRow>(),
      {
        accessorKey: 'supplierName',
        header: 'Supplier',
        size: 240,
        meta: { grow: true },
        cell: ({ row }) => (
          <div className="flex flex-col items-center">
            <span className="font-medium">{row.original.supplierName}</span>
            <StringCell value={row.original.supplierCode} mono />
          </div>
        ),
      },
      {
        id: 'units',
        header: 'Units',
        size: 140,
        enableSorting: false,
        cell: ({ row }) =>
          row.original.unitSymbols.length > 0 ? (
            row.original.unitSymbols.join(', ')
          ) : (
            <span className="text-muted-foreground">—</span>
          ),
      },
      {
        accessorKey: 'rule',
        header: 'Rule',
        size: 140,
        enableSorting: false,
        cell: ({ row }) => <SourcingRuleBadge rule={row.original.rule} />,
      },
      {
        accessorKey: 'validFrom',
        header: 'Valid',
        size: 210,
        cell: ({ row }) => (
          <SourcingRuleValidityCell
            validFrom={row.original.validFrom}
            validTo={row.original.validTo}
            validity={row.original.validity}
          />
        ),
      },
      {
        id: 'actions',
        header: '',
        enableSorting: false,
        enableHiding: false,
        cell: ({ row }) => (
          <SourcingRuleRowActions
            inventoryItemId={inventoryItemId}
            entry={row.original}
            onEdit={() => openEdit([row.original])}
          />
        ),
      },
    ],
    [inventoryItemId, openEdit],
  );

  const rulesTable = useDataTable({
    columns,
    query: rulesQuery,
    slug: `commerce-site-inventory-item-${inventoryItemId}-sourcing-rules`,
    label: 'sourcing rule',
    enableRowSelection: true,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: INVENTORY_ITEM_SOURCING_RULES_KEY(inventoryItemId) }),
  });

  const addAction = (
    <Button
      size="sm"
      permission={SITE_INVENTORY_ITEMS.sourcingRules.add}
      startAdornment={<Plus className="size-4" />}
      onClick={addDialog.open}
    >
      Add Sourcing Rules
    </Button>
  );

  return (
    <>
      <DataTable
        table={rulesTable}
        mode="tab"
        permission={SITE_INVENTORY_ITEMS.sourcingRules.view}
        searchConfig={{
          columns: [
            { id: 'supplierName', label: 'Supplier name' },
            { id: 'supplierCode', label: 'Supplier code' },
          ],
          searchAll: true,
        }}
        filters={[
          <SelectFilter key="rule" name="rule" label="Rule" options={RULE_OPTIONS} multiple />,
          <SelectFilter key="validity" name="validity" label="Validity" options={VALIDITY_OPTIONS} multiple />,
        ]}
        selectActions={(rows, selection) => (
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              permission={SITE_INVENTORY_ITEMS.sourcingRules.edit}
              startAdornment={<Pencil className="size-4" />}
              onClick={() =>
                openEdit(
                  rows.map((row) => row.original),
                  selection.clear,
                )
              }
            >
              Edit
            </Button>
            <Button
              size="sm"
              variant="destructive"
              permission={SITE_INVENTORY_ITEMS.sourcingRules.delete}
              startAdornment={<Trash2 className="size-4" />}
              isLoading={deleteMutation.isPending}
              onClick={async () => {
                const ok = await confirm({
                  title: `Remove ${pluralize('sourcing rule', selection.ids.length, true)}?`,
                  description: `The site may still buy ${inventoryItemName} from these suppliers unless it requires sourcing rules.`,
                  confirmLabel: 'Remove',
                  variant: 'destructive',
                });
                if (ok) deleteMutation.mutate(selection.ids, { onSuccess: () => selection.clear() });
              }}
            >
              Remove
            </Button>
          </div>
        )}
        toolbarActions={{ actions: addAction }}
        emptyStateConfig={{
          icon: ListChecks,
          title: 'No sourcing rules',
          description: `Say which suppliers this site may, should or must not buy ${inventoryItemName} from.`,
          action: addAction,
        }}
      />

      <Dialog
        handle={addDialog}
        icon={ListChecks}
        title="Add Sourcing Rules"
        description={`Which suppliers this site may, should or must not buy ${inventoryItemName} from.`}
        content={(close) => (
          <AddSourcingRulesDialog inventoryItemId={inventoryItemId} onSuccess={close} onCancel={close} />
        )}
      />
      {editing && (
        <Dialog
          handle={editDialog}
          icon={Pencil}
          title={
            editing.rules.length === 1
              ? 'Edit Sourcing Rule'
              : `Edit ${pluralize('Sourcing Rule', editing.rules.length, true)}`
          }
          description={
            editing.rules.length === 1
              ? `${inventoryItemName} from ${editing.rules[0].supplierName}`
              : 'Changes apply to every selected rule.'
          }
          content={(close) => (
            <EditSourcingRulesDialog
              inventoryItemId={inventoryItemId}
              rules={editing.rules}
              onSuccess={() => {
                editing.clear?.();
                close();
              }}
              onCancel={close}
            />
          )}
        />
      )}
    </>
  );
};

interface SourcingRuleRowActionsProps {
  inventoryItemId: string;
  entry: ItemSourcingRuleTableRow;
  onEdit: () => void;
}

// Edit the rule, or remove it
const SourcingRuleRowActions: React.FC<SourcingRuleRowActionsProps> = ({ inventoryItemId, entry, onEdit }) => {
  const deleteMutation = useDeleteSourcingRules(inventoryItemId);
  return (
    <RowActions
      actions={[
        {
          id: 'edit',
          icon: Pencil,
          label: 'Edit',
          permission: SITE_INVENTORY_ITEMS.sourcingRules.edit,
          onClick: onEdit,
        },
        {
          id: 'remove',
          icon: Trash2,
          label: 'Remove',
          variant: 'destructive',
          permission: SITE_INVENTORY_ITEMS.sourcingRules.delete,
          confirm: {
            title: `Remove the sourcing rule for ${entry.supplierName}?`,
            description: 'The site may still buy the item from this supplier unless it requires sourcing rules.',
            confirmLabel: 'Remove',
            variant: 'destructive',
          },
          onClick: () => deleteMutation.mutate([entry.id]),
        },
      ]}
    />
  );
};
