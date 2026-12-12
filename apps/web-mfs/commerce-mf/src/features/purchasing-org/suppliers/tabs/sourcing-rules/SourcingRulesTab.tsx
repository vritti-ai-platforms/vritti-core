import { PO_PURCHASES } from '@vritti/commerce-permissions/purchases';
import { PO_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { RowActions } from '@vritti/quantum-ui/DataTable';
import { DateFilter } from '@vritti/quantum-ui/DateFilter';
import { Building2, ListChecks } from 'lucide-react';
import type React from 'react';
import { useCallback } from 'react';
import { SourcingRuleTimelineTable } from '@/components/sourcing-rules/SourcingRuleTimelineTable';
import { useSetItemSiteSourcingRulesRequired } from '@/hooks/purchasing-org/purchases';
import { PO_SUPPLIER_SOURCING_RULES_TABLE_KEY, useSupplierSourcingRulesTable } from '@/hooks/purchasing-org/suppliers';
import type { SourcingRuleTimelineRow } from '@/schemas/sourcing-rules';
import { SiteFilter } from '@/selectors/site';

interface SourcingRulesTabProps {
  supplierId: string;
}

// The supplier's sourcing rules at one of the purchasing organization's sites as a timeline: a row per item it sells
// that the site carries, with the supplier's place in that item's order over time. Read-only — the site maintains its
// rules; the purchasing org keeps whether an item needs one
export const SourcingRulesTab: React.FC<SourcingRulesTabProps> = ({ supplierId }) => {
  const rulesQuery = useSupplierSourcingRulesTable(supplierId);
  const siteId = rulesQuery.data?.state.filters.context.find((condition) => condition.field === 'site')?.value;
  const rowActions = useCallback(
    (row: SourcingRuleTimelineRow) =>
      typeof siteId === 'string' ? <SourcingRuleRowActions row={row} siteId={siteId} /> : null,
    [siteId],
  );

  return (
    <SourcingRuleTimelineTable
      axis="supplier"
      query={rulesQuery}
      slug={`commerce-po-supplier-${supplierId}-sourcing-rules`}
      queryKey={PO_SUPPLIER_SOURCING_RULES_TABLE_KEY(supplierId)}
      permission={PO_SUPPLIERS.sourcingRules.view}
      contextBar={
        <>
          <SiteFilter name="site" label="Site" mode="context" clearable={false} selectFirst />
          <DateFilter name="asOf" label="As of" mode="context" defaultToToday />
        </>
      }
      rowActions={rowActions}
      emptyStateConfig={
        siteId
          ? {
              icon: Building2,
              title: 'No items',
              description: "The site carries none of the supplier's items and has no sourcing rules for it.",
            }
          : {
              icon: Building2,
              title: 'No sites',
              description: 'Add a site to this purchasing organization to see its sourcing rules.',
            }
      }
    />
  );
};

interface SourcingRuleRowActionsProps {
  row: SourcingRuleTimelineRow;
  siteId: string;
}

// Whether the item needs a sourcing rule at the site — a purchasing setting the purchasing org keeps
const SourcingRuleRowActions: React.FC<SourcingRuleRowActionsProps> = ({ row, siteId }) => {
  const requiredMutation = useSetItemSiteSourcingRulesRequired();
  const required = row.sourcingRulesRequired === true;

  return (
    <RowActions
      actions={[
        {
          id: 'sourcing-rules-required',
          icon: ListChecks,
          label: required ? "Follow the Site's Rule" : 'Require Sourcing Rules',
          permission: PO_PURCHASES.settings.edit,
          disabled: row.siteSourcingRulesRequired || row.sourcingRulesRequired === null,
          disabledTip: row.siteSourcingRulesRequired
            ? 'The site requires sourcing rules for every item.'
            : `The site doesn't carry ${row.inventoryItemName}.`,
          confirm: required
            ? {
                title: `Let the site buy ${row.inventoryItemName} from any supplier?`,
                description: `The site's own rule decides whether ${row.inventoryItemName} needs a sourcing rule.`,
                confirmLabel: "Follow the Site's Rule",
              }
            : {
                title: `Require sourcing rules for ${row.inventoryItemName}?`,
                description: `The site can then order ${row.inventoryItemName} only from suppliers with a sourcing rule that is in force and not blocked.`,
                confirmLabel: 'Require Sourcing Rules',
              },
          onClick: () =>
            requiredMutation.mutateAsync({ inventoryItemId: row.inventoryItemId, siteId, required: !required }),
        },
      ]}
    />
  );
};
