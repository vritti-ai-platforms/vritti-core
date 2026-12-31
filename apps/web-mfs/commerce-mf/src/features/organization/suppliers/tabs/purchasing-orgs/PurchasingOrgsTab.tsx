import { useQueryClient } from '@tanstack/react-query';
import { ORG_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { Button } from '@vritti/quantum-ui/Button';
import { type ColumnDef, DataTable, RowActions, StringCell, useDataTable } from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog, useFormatters } from '@vritti/quantum-ui/hooks';
import { SelectFilter } from '@vritti/quantum-ui/Select';
import { StatusSwitch } from '@vritti/quantum-ui/StatusSwitch';
import { Building2, Pencil, Plus } from 'lucide-react';
import { useMemo } from 'react';
import type { BuyingTermsSupplier } from '@/components/suppliers/useBuyingTermsSections';
import {
  ORG_SUPPLIER_PO_ENROLLMENTS_TABLE_KEY,
  useSetSupplierPoEnrollmentActive,
  useSetSupplierPoEnrollmentPurchasingBlocked,
  useSupplierPoEnrollmentsTable,
} from '@/hooks/organization/suppliers';
import {
  PURCHASE_CONFIRMATION_LABELS,
  PURCHASE_CONFIRMATION_OPTIONS,
  PURCHASE_INVOICING_LABELS,
  PURCHASE_INVOICING_OPTIONS,
  PURCHASE_ORDERING_LABELS,
  PURCHASE_ORDERING_OPTIONS,
} from '@/schemas/purchase-controls';
import type { SupplierPoEnrollment } from '@/schemas/supplier-po-enrollments';
import { PaymentTermFilter } from '@/selectors/payment-term';
import { EditPoEnrollmentForm } from './forms/EditPoEnrollmentForm';
import { EnrollInPurchasingOrgForm } from './forms/EnrollInPurchasingOrgForm';

interface PurchasingOrgsTabProps {
  supplierId: string;
  supplier: BuyingTermsSupplier;
}

// Shows the supplier's purchasing-org enrollments, with the organization's and the purchasing org's status combined
export const PurchasingOrgsTab = ({ supplierId, supplier }: PurchasingOrgsTabProps) => {
  const queryClient = useQueryClient();
  const fmt = useFormatters();
  const tableQuery = useSupplierPoEnrollmentsTable(supplierId);
  const addDialog = useDialog();
  const setActiveMutation = useSetSupplierPoEnrollmentActive();
  const setBlockedMutation = useSetSupplierPoEnrollmentPurchasingBlocked();

  const columns = useMemo<ColumnDef<SupplierPoEnrollment>[]>(
    () => [
      {
        accessorKey: 'purchasingOrganizationName',
        header: 'Purchasing Org',
        enableSorting: false,
        cell: ({ row }) => <StringCell value={row.original.purchasingOrganizationName} />,
      },
      {
        id: 'defaults',
        header: 'Defaults',
        columns: [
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
            accessorKey: 'ordering',
            header: 'Ordering',
            cell: ({ row }) =>
              row.original.supplyingSite ? '—' : <StringCell value={PURCHASE_ORDERING_LABELS[row.original.ordering]} />,
          },
          {
            accessorKey: 'confirmation',
            header: 'Sent before the Goods',
            cell: ({ row }) =>
              row.original.supplyingSite ? (
                '—'
              ) : (
                <StringCell value={PURCHASE_CONFIRMATION_LABELS[row.original.confirmation]} />
              ),
          },
          {
            accessorKey: 'invoicing',
            header: 'Invoicing',
            cell: ({ row }) =>
              row.original.supplyingSite ? (
                '—'
              ) : (
                <StringCell value={PURCHASE_INVOICING_LABELS[row.original.invoicing]} />
              ),
          },
        ],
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
        enableSorting: false,
        cell: ({ row }) => (
          <StatusSwitch
            checked={row.original.isActive}
            permission={ORG_SUPPLIERS.purchasingOrgs.toggle}
            disabled={!row.original.isSupplierActive}
            disabledTip="Supplier inactive at organization level"
            isLoading={
              setActiveMutation.isPending &&
              setActiveMutation.variables?.purchasingOrganizationId === row.original.purchasingOrganizationId
            }
            onCheckedChange={(isActive) =>
              setActiveMutation.mutate({
                supplierId,
                purchasingOrganizationId: row.original.purchasingOrganizationId,
                isActive,
              })
            }
            ariaLabel={`Mark ${row.original.partyName} active in ${row.original.purchasingOrganizationName}`}
          />
        ),
      },
      {
        id: 'blocks',
        header: 'Blocks',
        columns: [
          {
            accessorKey: 'purchasingBlocked',
            header: 'Purchasing',
            enableSorting: false,
            cell: ({ row }) => (
              <StatusSwitch
                tone="destructive"
                activeLabel="Blocked"
                inactiveLabel="Allowed"
                checked={row.original.purchasingBlocked}
                permission={ORG_SUPPLIERS.purchasingOrgs.purchasingBlock}
                disabled={row.original.supplierPurchasingBlocked}
                disabledTip="Purchasing is blocked in organisation level"
                isLoading={
                  setBlockedMutation.isPending &&
                  setBlockedMutation.variables?.purchasingOrganizationId === row.original.purchasingOrganizationId
                }
                onCheckedChange={(purchasingBlocked) =>
                  setBlockedMutation.mutate({
                    supplierId,
                    purchasingOrganizationId: row.original.purchasingOrganizationId,
                    purchasingBlocked,
                  })
                }
                ariaLabel={`Block purchasing from ${row.original.partyName} in ${row.original.purchasingOrganizationName}`}
              />
            ),
          },
        ],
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
                permission: ORG_SUPPLIERS.purchasingOrgs.edit,
                dialog: {
                  title: 'Edit Buying Terms',
                  description: `Update the terms the supplier is bought on in ${row.original.purchasingOrganizationName}.`,
                  className: 'max-w-3xl',
                  content: (close) => (
                    <EditPoEnrollmentForm enrollment={row.original} onSuccess={close} onCancel={close} />
                  ),
                },
              },
            ]}
          />
        ),
      },
    ],
    [fmt, supplierId, setActiveMutation, setBlockedMutation],
  );

  const table = useDataTable({
    columns,
    slug: `commerce-org-supplier-${supplierId}-po-enrollments`,
    label: 'purchasing org',
    query: tableQuery,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: ORG_SUPPLIER_PO_ENROLLMENTS_TABLE_KEY(supplierId) }),
  });

  const addButton = (
    <Button
      shortcut="n"
      size="sm"
      permission={ORG_SUPPLIERS.purchasingOrgs.add}
      startAdornment={<Plus className="size-4" />}
      onClick={addDialog.open}
    >
      Enroll in Purchase Org
    </Button>
  );

  return (
    <>
      <DataTable
        table={table}
        mode="tab"
        permission={ORG_SUPPLIERS.purchasingOrgs.view}
        searchConfig={{
          columns: [
            { id: 'paymentTermName', label: 'Payment term' },
            { id: 'currencyCode', label: 'Currency' },
          ],
          searchAll: true,
        }}
        contextBar={
          <SelectFilter
            name="isActive"
            label="Status"
            options={[
              { label: 'Active', value: 'true' },
              { label: 'Inactive', value: 'false' },
            ]}
            placeholder="All"
            mode="context"
          />
        }
        filters={[
          <PaymentTermFilter key="paymentTermId" name="paymentTermId" label="Payment Term" multiple />,
          <SelectFilter key="ordering" name="ordering" label="Ordering" options={PURCHASE_ORDERING_OPTIONS} />,
          <SelectFilter
            key="confirmation"
            name="confirmation"
            label="Sent before the Goods"
            options={PURCHASE_CONFIRMATION_OPTIONS}
          />,
          <SelectFilter key="invoicing" name="invoicing" label="Invoicing" options={PURCHASE_INVOICING_OPTIONS} />,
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
          title: 'Not enrolled in a purchasing organization',
          description: 'Add the supplier to a purchasing organization with the terms it buys on there.',
          action: addButton,
        }}
      />
      <Dialog
        handle={addDialog}
        icon={Building2}
        title="Enroll in Purchase Org"
        description="Enroll the supplier in a purchasing organization with the terms it buys on there."
        className="max-w-3xl"
        content={(close) => (
          <EnrollInPurchasingOrgForm supplierId={supplierId} supplier={supplier} onSuccess={close} onCancel={close} />
        )}
      />
    </>
  );
};
