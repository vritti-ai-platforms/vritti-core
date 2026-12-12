import { SITE_INVENTORY_ITEMS } from '@vritti/commerce-permissions/inventory-items';
import { Button } from '@vritti/quantum-ui/Button';
import type { RowMove } from '@vritti/quantum-ui/DataTable';
import { DateFilter } from '@vritti/quantum-ui/DateFilter';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDataDialog, useWorkspaceTimeZone } from '@vritti/quantum-ui/hooks';
import { isoTodayDate } from '@vritti/quantum-ui/timezone';
import { ArrowUpDown, ListChecks, Pencil, Plus } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import {
  SourcingRuleTimelineTable,
  type SourcingTimelineEditing,
} from '@/components/sourcing-rules/SourcingRuleTimelineTable';
import { INVENTORY_ITEM_SOURCING_RULES_KEY, useSourcingRulesTable } from '@/hooks/site/inventory-items';
import { AddSourcingRulesDialog, type AddSourcingRulesPrefill } from './forms/AddSourcingRulesDialog';
import { type EditedSourcingRule, EditSourcingRuleDialog } from './forms/EditSourcingRuleDialog';
import { MoveSourcingRuleDialog, type SourcingRuleMoveRequest } from './forms/MoveSourcingRuleDialog';

interface SourcingRulesTabProps {
  inventoryItemId: string;
  inventoryItemName: string;
}

// The site's sourcing rules for the item as a timeline: a row per supplier that sells it, its rules over time, and
// the order the allowed suppliers come in (the first is the preferred one). The site maintains them: a bar edits its
// rule, a gap adds one, dragging a row moves the supplier from the as-of day
export const SourcingRulesTab: React.FC<SourcingRulesTabProps> = ({ inventoryItemId, inventoryItemName }) => {
  const today = isoTodayDate(useWorkspaceTimeZone());
  const addDialog = useDataDialog<AddSourcingRulesPrefill>();
  const editDialog = useDataDialog<EditedSourcingRule>();
  const moveDialog = useDataDialog<SourcingRuleMoveRequest>();
  const rulesQuery = useSourcingRulesTable(inventoryItemId);
  // the day the rows on screen were read on, which a drag moves the supplier from
  const readOn = rulesQuery.data?.state.filters.context.find((condition) => condition.field === 'asOf')?.value;
  const asOf = typeof readOn === 'string' && readOn ? readOn : today;

  const openAdd = addDialog.open;
  const openEdit = editDialog.open;
  const openMove = moveDialog.open;
  const timelineEditing = useMemo<SourcingTimelineEditing>(
    () => ({
      onRuleClick: (row, rule) =>
        openEdit({
          ruleId: rule.ruleId,
          supplierName: row.supplierName,
          rule: rule.rule,
          validFrom: rule.ruleFrom,
          validTo: rule.ruleTo,
        }),
      onGapClick: (row, gap) => openAdd({ supplierIds: [row.supplierId], validFrom: gap.from, validTo: gap.to }),
      // a drop moves the supplier next to the row it landed on, from the as-of day; the dialog confirms the period
      onMove: (move: RowMove, rows) => {
        const moved = rows.find((row) => row.key === move.id);
        const anchor = rows.find((row) => row.key === move.anchorId);
        if (!moved || !anchor) return;
        openMove({
          supplierId: moved.supplierId,
          supplierName: moved.supplierName,
          anchorSupplierId: anchor.supplierId,
          anchorName: anchor.supplierName,
          type: move.type,
        });
      },
      addAction: (
        <Button
          size="sm"
          shortcut="n"
          permission={SITE_INVENTORY_ITEMS.sourcingRules.add}
          startAdornment={<Plus className="size-4" />}
          onClick={() => openAdd({})}
        >
          Add Sourcing Rule
        </Button>
      ),
    }),
    [openAdd, openEdit, openMove],
  );

  return (
    <>
      <SourcingRuleTimelineTable
        axis="item"
        query={rulesQuery}
        slug={`commerce-site-inventory-item-${inventoryItemId}-sourcing-rules`}
        queryKey={[...INVENTORY_ITEM_SOURCING_RULES_KEY(inventoryItemId), 'table']}
        permission={SITE_INVENTORY_ITEMS.sourcingRules.view}
        contextBar={<DateFilter name="asOf" label="As of" mode="context" defaultToToday />}
        editing={timelineEditing}
      />

      <Dialog
        handle={addDialog}
        icon={ListChecks}
        title="Add Sourcing Rule"
        description={`Which suppliers this site may or must not buy ${inventoryItemName} from, and when.`}
        className="max-w-4xl"
        render={(close, prefill) => (
          <AddSourcingRulesDialog
            inventoryItemId={inventoryItemId}
            today={today}
            prefill={prefill}
            onSuccess={close}
            onCancel={close}
          />
        )}
      />
      <Dialog
        handle={editDialog}
        icon={Pencil}
        title={(editing) => `${editing.supplierName} · Sourcing Rule`}
        description={`Change what this rule says about buying ${inventoryItemName}, or when it holds.`}
        className="max-w-4xl"
        render={(close, editing) => (
          <EditSourcingRuleDialog
            inventoryItemId={inventoryItemId}
            editing={editing}
            today={today}
            onSuccess={close}
            onCancel={close}
          />
        )}
      />
      <Dialog
        handle={moveDialog}
        icon={ArrowUpDown}
        title={(moving) => `Move ${moving.supplierName}`}
        description={`Change where this supplier comes in the order for ${inventoryItemName}.`}
        className="max-w-4xl"
        render={(close, moving) => (
          <MoveSourcingRuleDialog
            inventoryItemId={inventoryItemId}
            move={moving}
            asOf={asOf}
            today={today}
            onSuccess={close}
            onCancel={close}
          />
        )}
      />
    </>
  );
};
