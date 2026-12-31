import { ORG_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { Badge } from '@vritti/quantum-ui/Badge';
import { type ColumnDef, DataTable, useDataTable } from '@vritti/quantum-ui/DataTable';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { StatusSwitch } from '@vritti/quantum-ui/StatusSwitch';
import { Building2 } from 'lucide-react';
import { useMemo } from 'react';
import { useSupplierSettings, useUpdateSupplierSettings } from '@/hooks/organization/suppliers';
import type { PurchasingOrgRule, PurchasingOrgSupplierSettingsRow } from '@/schemas/suppliers';

// What the organization lets each of its purchasing orgs add to its records, document by document: supplier items from
// its quotations and its sent purchase orders, and new MRPs from its quotations (otherwise it picks an existing one)
export const SupplierSettingsPage = () => {
  const settingsQuery = useSupplierSettings();
  const updateMutation = useUpdateSupplierSettings();

  const columns = useMemo<ColumnDef<PurchasingOrgSupplierSettingsRow>[]>(() => {
    const pending = (purchasingOrganizationId: string) =>
      updateMutation.isPending && updateMutation.variables?.purchasingOrganizationId === purchasingOrganizationId;
    // Builds one rule's column: an Allowed / Not Allowed switch for the purchasing org
    const ruleColumn = (
      rule: PurchasingOrgRule,
      header: string,
      does: string,
    ): ColumnDef<PurchasingOrgSupplierSettingsRow> => ({
      accessorKey: rule,
      header,
      cell: ({ row }) => (
        <StatusSwitch
          checked={row.original[rule]}
          activeLabel="Allowed"
          inactiveLabel="Not Allowed"
          permission={ORG_SUPPLIERS.purchasingOrgRules.edit}
          isLoading={pending(row.original.purchasingOrganizationId)}
          onCheckedChange={(allowed) =>
            updateMutation.mutate({ purchasingOrganizationId: row.original.purchasingOrganizationId, [rule]: allowed })
          }
          ariaLabel={`${row.original.purchasingOrganizationName}'s ${does}`}
        />
      ),
    });
    return [
      {
        accessorKey: 'purchasingOrganizationName',
        header: 'Purchasing Organization',
        cell: ({ row }) => (
          <div className="flex flex-col items-center">
            <span className="inline-flex items-center gap-2 font-medium">
              {row.original.purchasingOrganizationName}
              {!row.original.isActive && <Badge variant="secondary">Inactive</Badge>}
            </span>
            <span className="font-mono text-xs text-muted-foreground">{row.original.purchasingOrganizationCode}</span>
          </div>
        ),
      },
      {
        id: 'quotations',
        header: 'Quotations',
        columns: [
          ruleColumn('quotationsAddSupplierItems', 'New supplier items', 'quotations may add supplier items'),
          ruleColumn('quotationsAddMrps', 'New MRPs', 'quotations may add MRPs'),
        ],
      },
      {
        id: 'purchaseOrders',
        header: 'Purchase Orders',
        columns: [
          ruleColumn('purchaseOrdersAddSupplierItems', 'New supplier items', 'purchase orders may add supplier items'),
          ruleColumn('purchaseOrdersAddMrps', 'New MRPs', 'purchase orders may add MRPs'),
        ],
      },
    ];
  }, [updateMutation]);

  const settingsTable = useDataTable({
    columns,
    query: {
      data: settingsQuery.data ? { result: settingsQuery.data, count: settingsQuery.data.length } : undefined,
      isLoading: settingsQuery.isLoading,
    },
    slug: 'commerce-org-supplier-settings',
    label: 'purchasing organization',
    enableRowSelection: false,
    enableSorting: false,
  });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Purchasing Org Rules"
        description="What each purchasing organization can add to your organization's records while it buys"
      />
      <DataTable
        table={settingsTable}
        permission={ORG_SUPPLIERS.purchasingOrgRules.view}
        emptyStateConfig={{
          icon: Building2,
          title: 'No purchasing organizations',
          description: 'Your organization has no purchasing organization yet.',
        }}
      />
    </div>
  );
};
