import { useQueryClient } from '@tanstack/react-query';
import { ORG_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { Button } from '@vritti/quantum-ui/Button';
import { type ColumnDef, DataTable, StringCell, useDataTable } from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog, useFormatters } from '@vritti/quantum-ui/hooks';
import { SelectFilter } from '@vritti/quantum-ui/Select';
import { StatusSwitch } from '@vritti/quantum-ui/StatusSwitch';
import { Building2, Plus } from 'lucide-react';
import { useMemo } from 'react';
import { usePurchaseTypes } from '@/hooks/organization/purchase-types';
import { ORG_SUPPLIER_PURCHASING_ORGS_TABLE_KEY, useSupplierPurchasingOrgsTable } from '@/hooks/organization/suppliers';
import type { SupplierPurchasingOrg } from '@/schemas/supplier-purchasing-orgs';
import { PaymentTermFilter } from '@/selectors/payment-term';
import { PurchasingOrganizationFilter } from '@/selectors/purchasing-organization';
import { AddToPurchasingOrgForm } from './forms/AddToPurchasingOrgForm';

interface PurchasingOrgsTabProps {
  supplierId: string;
}

const SET_IN_PURCHASING_ORG = "Set in the purchasing organization's Suppliers";

// The purchasing orgs a supplier is extended to and its buying terms in each. The organization adds the supplier to a
// purchasing org with its first terms; from then on the terms are that purchasing org's own to change
export const PurchasingOrgsTab = ({ supplierId }: PurchasingOrgsTabProps) => {
  const queryClient = useQueryClient();
  const fmt = useFormatters();
  const { data: purchaseTypes, typeOf } = usePurchaseTypes();
  const tableQuery = useSupplierPurchasingOrgsTable(supplierId);
  const addDialog = useDialog();

  const columns = useMemo<ColumnDef<SupplierPurchasingOrg>[]>(
    () => [
      {
        accessorKey: 'purchasingOrganizationName',
        header: 'Purchasing Org',
        enableSorting: false,
        cell: ({ row }) => <StringCell value={row.original.purchasingOrganizationName} />,
      },
      {
        accessorKey: 'currencyCode',
        header: 'Currency',
        cell: ({ row }) => <StringCell value={row.original.currencyCodes.join(', ')} mono />,
      },
      {
        accessorKey: 'paymentTermName',
        header: 'Payment Term',
        cell: ({ row }) => <StringCell value={row.original.paymentTermName} />,
      },
      {
        accessorKey: 'purchaseType',
        header: 'Purchase Type',
        cell: ({ row }) => <StringCell value={typeOf(row.original.purchaseType)?.label} />,
      },
      {
        accessorKey: 'approvalEnabled',
        header: 'Approval',
        cell: ({ row }) =>
          row.original.approvalEnabled ? (
            <div className="flex flex-col">
              <span className="font-mono text-sm">From {fmt.currency(row.original.approvalThreshold).primary}</span>
              <span className="text-xs text-muted-foreground">{row.original.approverNames.join(', ')}</span>
            </div>
          ) : (
            '—'
          ),
      },
      {
        accessorKey: 'isActive',
        header: 'Status',
        cell: ({ row }) => (
          <StatusSwitch
            checked={row.original.isActive}
            disabled
            disabledTip={SET_IN_PURCHASING_ORG}
            onCheckedChange={() => undefined}
            ariaLabel={`${row.original.partyName} active in ${row.original.purchasingOrganizationName}`}
          />
        ),
      },
      {
        accessorKey: 'purchasingBlocked',
        header: 'Purchasing',
        cell: ({ row }) => (
          <StatusSwitch
            tone="destructive"
            activeLabel="Blocked"
            inactiveLabel="Allowed"
            checked={row.original.purchasingBlocked}
            disabled
            disabledTip={SET_IN_PURCHASING_ORG}
            onCheckedChange={() => undefined}
            ariaLabel={`Purchasing from ${row.original.partyName} in ${row.original.purchasingOrganizationName}`}
          />
        ),
      },
    ],
    [fmt, typeOf],
  );

  const table = useDataTable({
    columns,
    slug: `commerce-org-supplier-${supplierId}-purchasing-orgs`,
    label: 'purchasing org',
    query: tableQuery,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: ORG_SUPPLIER_PURCHASING_ORGS_TABLE_KEY(supplierId) }),
  });

  const addButton = (
    <Button
      size="sm"
      permission={ORG_SUPPLIERS.purchasingOrgs.add}
      startAdornment={<Plus className="size-4" />}
      onClick={addDialog.open}
    >
      Add to Purchasing Org
    </Button>
  );

  return (
    <>
      <DataTable
        table={table}
        mode="tab"
        permission={ORG_SUPPLIERS.view}
        searchConfig={{
          columns: [
            { id: 'paymentTermName', label: 'Payment term' },
            { id: 'currencyCode', label: 'Currency' },
          ],
          searchAll: true,
        }}
        filters={[
          <PurchasingOrganizationFilter key="purchasingOrganizationId" multiple />,
          <PaymentTermFilter key="paymentTermId" name="paymentTermId" label="Payment Term" multiple />,
          <SelectFilter
            key="purchaseType"
            name="purchaseType"
            label="Purchase Type"
            options={(purchaseTypes ?? []).map((type) => ({ label: type.label, value: type.value }))}
          />,
          <SelectFilter
            key="approvalEnabled"
            name="approvalEnabled"
            label="Approval"
            options={[
              { label: 'Needs approval', value: 'true' },
              { label: 'No approval', value: 'false' },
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
          <SelectFilter
            key="purchasingBlocked"
            name="purchasingBlocked"
            label="Purchasing"
            options={[
              { label: 'Blocked', value: 'true' },
              { label: 'Allowed', value: 'false' },
            ]}
          />,
        ]}
        toolbarActions={{ actions: addButton }}
        emptyStateConfig={{
          icon: Building2,
          title: 'Not extended to a purchasing organization',
          description: 'Add the supplier to a purchasing organization with the terms it buys on there.',
          action: addButton,
        }}
      />
      <Dialog
        handle={addDialog}
        icon={Building2}
        title="Add to Purchasing Org"
        description="Extend the supplier to a purchasing organization with the terms it buys on there."
        className="max-w-3xl"
        content={(close) => <AddToPurchasingOrgForm supplierId={supplierId} onSuccess={close} onCancel={close} />}
      />
    </>
  );
};
