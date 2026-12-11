import { useQueryClient } from '@tanstack/react-query';
import { PO_PURCHASES } from '@vritti/commerce-permissions/purchases';
import { PO_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { type ColumnDef, DataTable, RowActions, useDataTable } from '@vritti/quantum-ui/DataTable';
import { DateFilter } from '@vritti/quantum-ui/DateFilter';
import { SelectFilter } from '@vritti/quantum-ui/Select';
import { Building2, ListChecks } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import { SourcingRuleBadge, SourcingRuleValidityCell } from '@/components/sourcing-rules/SourcingRuleCells';
import { useSetItemSiteSourcingRulesRequired } from '@/hooks/purchasing-org/purchases';
import { PO_SUPPLIER_SOURCING_RULES_TABLE_KEY, useSupplierSourcingRulesTable } from '@/hooks/purchasing-org/suppliers';
import {
  SOURCING_RULE_KIND_LABELS,
  SOURCING_RULE_NEED_LABELS,
  SOURCING_RULE_VALIDITY_LABELS,
  SourcingRuleKindValues,
  SourcingRuleNeedValues,
  SourcingRuleValidityValues,
  type SupplierSourcingRuleTableRow,
} from '@/schemas/sourcing-rules';
import { SiteFilter } from '@/selectors/site';

const RULE_OPTIONS = Object.values(SourcingRuleKindValues).map((rule) => ({
  value: rule,
  label: SOURCING_RULE_KIND_LABELS[rule],
}));
const VALIDITY_OPTIONS = Object.values(SourcingRuleValidityValues).map((validity) => ({
  value: validity,
  label: SOURCING_RULE_VALIDITY_LABELS[validity],
}));
const NEED_OPTIONS = Object.values(SourcingRuleNeedValues).map((need) => ({
  value: need,
  label: SOURCING_RULE_NEED_LABELS[need],
}));

// Whether the item needs a sourcing rule at the rule's site, by its own or the site's rule
const needsRule = (rule: SupplierSourcingRuleTableRow) =>
  rule.siteSourcingRulesRequired || rule.sourcingRulesRequired === true;

interface SourcingRulesTabProps {
  supplierId: string;
}

// Lists the sourcing rules naming the supplier at the context's site, read-only — each site maintains its own on its
// inventory items; each rule is read as in force or not on the As of day, else today
export const SourcingRulesTab: React.FC<SourcingRulesTabProps> = ({ supplierId }) => {
  const queryClient = useQueryClient();
  const sourcingRulesQuery = useSupplierSourcingRulesTable(supplierId);

  const columns = useMemo<ColumnDef<SupplierSourcingRuleTableRow>[]>(
    () => [
      {
        accessorKey: 'inventoryItemName',
        header: 'Item',
        size: 260,
        meta: { grow: true },
        cell: ({ row }) => <span className="font-medium">{row.original.inventoryItemName}</span>,
      },
      {
        accessorKey: 'rule',
        header: 'Rule',
        size: 150,
        enableSorting: false,
        cell: ({ row }) => <SourcingRuleBadge rule={row.original.rule} needsRule={needsRule(row.original)} />,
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
        cell: ({ row }) => <SourcingRuleRowActions entry={row.original} />,
      },
    ],
    [],
  );

  const sourcingRulesTable = useDataTable({
    columns,
    query: sourcingRulesQuery,
    slug: `commerce-po-supplier-${supplierId}-sourcing-rules`,
    label: 'sourcing rule',
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: PO_SUPPLIER_SOURCING_RULES_TABLE_KEY(supplierId) }),
  });
  const siteId = sourcingRulesTable.contextValue('site');

  return (
    <DataTable
      table={sourcingRulesTable}
      mode="tab"
      permission={PO_SUPPLIERS.sourcingRules.view}
      contextBar={
        <>
          <SiteFilter name="site" label="Site" mode="context" clearable={false} selectFirst />
          <DateFilter name="asOf" label="As of" mode="context" />
        </>
      }
      searchConfig={{ columns: [{ id: 'inventoryItemName', label: 'Item' }], searchAll: true }}
      filters={[
        <SelectFilter key="rule" name="rule" label="Rule" options={RULE_OPTIONS} multiple />,
        <SelectFilter key="validity" name="validity" label="Validity" options={VALIDITY_OPTIONS} multiple />,
        <SelectFilter
          key="needsSourcingRule"
          name="needsSourcingRule"
          label="Needs a Rule"
          options={NEED_OPTIONS}
          multiple
        />,
      ]}
      emptyStateConfig={
        siteId
          ? {
              icon: Building2,
              title: 'No sourcing rules',
              description: "This site has no sourcing rules for the supplier's items. Sites add them on their items.",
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
  entry: SupplierSourcingRuleTableRow;
}

// Whether the item needs a sourcing rule at the rule's site — a purchasing setting the purchasing org keeps
const SourcingRuleRowActions: React.FC<SourcingRuleRowActionsProps> = ({ entry }) => {
  const requiredMutation = useSetItemSiteSourcingRulesRequired();
  const required = entry.sourcingRulesRequired === true;

  return (
    <RowActions
      actions={[
        {
          id: 'sourcing-rules-required',
          icon: ListChecks,
          label: required ? "Follow the Site's Rule" : 'Require Sourcing Rules',
          permission: PO_PURCHASES.settings.edit,
          disabled: entry.siteSourcingRulesRequired || entry.sourcingRulesRequired === null,
          disabledTip: entry.siteSourcingRulesRequired
            ? `${entry.siteName} requires sourcing rules for every item.`
            : `${entry.siteName} doesn't carry ${entry.inventoryItemName}.`,
          confirm: required
            ? {
                title: `Let ${entry.siteName} buy ${entry.inventoryItemName} from any supplier?`,
                description: `${entry.siteName}'s own rule decides whether ${entry.inventoryItemName} needs a sourcing rule.`,
                confirmLabel: "Follow the Site's Rule",
              }
            : {
                title: `Require sourcing rules for ${entry.inventoryItemName}?`,
                description: `${entry.siteName} can then order ${entry.inventoryItemName} only from suppliers with a sourcing rule that is in force and not blocked.`,
                confirmLabel: 'Require Sourcing Rules',
              },
          onClick: () =>
            requiredMutation.mutate({
              inventoryItemId: entry.inventoryItemId,
              siteId: entry.siteId,
              required: !required,
            }),
        },
      ]}
    />
  );
};
