import { useQueryClient } from '@tanstack/react-query';
import { ORG_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { Button } from '@vritti/quantum-ui/Button';
import { type ColumnDef, DataTable, RowActions, StringCell, useDataTable } from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { SelectFilter } from '@vritti/quantum-ui/Select';
import { StatusSwitch } from '@vritti/quantum-ui/StatusSwitch';
import { Landmark, Pencil, Plus } from 'lucide-react';
import { useMemo } from 'react';
import {
  ORG_SUPPLIER_LE_ENROLLMENTS_TABLE_KEY,
  useSetSupplierLeEnrollmentActive,
  useSetSupplierLeEnrollmentPaymentBlocked,
  useSetSupplierLeEnrollmentPostingBlocked,
  useSupplierLeEnrollmentsTable,
} from '@/hooks/organization/suppliers';
import { PAYMENT_METHOD_OPTIONS, paymentMethodLabel } from '@/schemas/payment-methods';
import type { OrgSupplierLeEnrollment } from '@/schemas/supplier-le-enrollments';
import { PaymentTermFilter } from '@/selectors/payment-term';
import { EditLeEnrollmentForm } from './forms/EditLeEnrollmentForm';
import { EnrollInLegalEntityForm } from './forms/EnrollInLegalEntityForm';

interface LegalEntitiesTabProps {
  supplierId: string;
  partyId: string;
  // Whether the supplier is one of our sites, which sells at a transfer markup
  internal: boolean;
}

const POSTING_BLOCKED_CENTRALLY = 'Posting is blocked in organisation level';

// Shows the supplier's legal-entity enrollments, with the organization's and the legal entity's status combined
export const LegalEntitiesTab = ({ supplierId, partyId, internal }: LegalEntitiesTabProps) => {
  const queryClient = useQueryClient();
  const tableQuery = useSupplierLeEnrollmentsTable(supplierId);
  const addDialog = useDialog();
  const setActiveMutation = useSetSupplierLeEnrollmentActive();
  const setPostingBlockedMutation = useSetSupplierLeEnrollmentPostingBlocked();
  const setPaymentBlockedMutation = useSetSupplierLeEnrollmentPaymentBlocked();

  const columns = useMemo<ColumnDef<OrgSupplierLeEnrollment>[]>(
    () => [
      {
        accessorKey: 'legalEntityName',
        header: 'Legal Entity',
        enableSorting: false,
        cell: ({ row }) => <StringCell value={row.original.legalEntityName} />,
      },
      {
        id: 'defaults',
        header: 'Defaults',
        columns: [
          {
            accessorKey: 'defaultPaymentTermName',
            header: 'Payment Term',
            cell: ({ row }) => <StringCell value={row.original.defaultPaymentTermName} />,
          },
          ...(internal
            ? [
                {
                  accessorKey: 'transferMarkupPercent',
                  header: 'Transfer Markup',
                  cell: ({ row }) => <StringCell value={`${row.original.transferMarkupPercent}%`} />,
                } satisfies ColumnDef<OrgSupplierLeEnrollment>,
              ]
            : []),
          {
            accessorKey: 'preferredPaymentMethod',
            header: 'Payment Method',
            cell: ({ row }) => {
              const method = row.original.preferredPaymentMethod;
              return <StringCell value={method ? paymentMethodLabel(method) : null} />;
            },
          },
          {
            id: 'bankAccount',
            header: 'Pay-to Account',
            enableSorting: false,
            cell: ({ row }) =>
              row.original.bankAccountName ? (
                <div className="flex flex-col">
                  <span className="text-sm">{row.original.bankAccountName}</span>
                  {row.original.bankName && (
                    <span className="text-xs text-muted-foreground">{row.original.bankName}</span>
                  )}
                </div>
              ) : (
                '—'
              ),
          },
        ],
      },
      {
        accessorKey: 'isActive',
        header: 'Status',
        enableSorting: false,
        cell: ({ row }) => (
          <StatusSwitch
            checked={row.original.isActive}
            permission={ORG_SUPPLIERS.leEnrollments.toggle}
            disabled={!row.original.supplierIsActive}
            disabledTip="Supplier inactive at organization level"
            isLoading={
              setActiveMutation.isPending && setActiveMutation.variables?.legalEntityId === row.original.legalEntityId
            }
            onCheckedChange={(isActive) =>
              setActiveMutation.mutate({ supplierId, legalEntityId: row.original.legalEntityId, isActive })
            }
            ariaLabel={`Mark ${row.original.partyName} active in ${row.original.legalEntityName}`}
          />
        ),
      },
      {
        id: 'blocks',
        header: 'Blocks',
        columns: [
          {
            accessorKey: 'postingBlocked',
            header: 'Posting',
            enableSorting: false,
            cell: ({ row }) => (
              <StatusSwitch
                tone="destructive"
                activeLabel="Blocked"
                inactiveLabel="Allowed"
                checked={row.original.postingBlocked}
                permission={ORG_SUPPLIERS.leEnrollments.postingBlock}
                disabled={row.original.supplierPostingBlocked}
                disabledTip={POSTING_BLOCKED_CENTRALLY}
                isLoading={
                  setPostingBlockedMutation.isPending &&
                  setPostingBlockedMutation.variables?.legalEntityId === row.original.legalEntityId
                }
                onCheckedChange={(postingBlocked) =>
                  setPostingBlockedMutation.mutate({
                    supplierId,
                    legalEntityId: row.original.legalEntityId,
                    postingBlocked,
                  })
                }
                ariaLabel={`Block posting for ${row.original.partyName} in ${row.original.legalEntityName}`}
              />
            ),
          },
          {
            accessorKey: 'paymentBlocked',
            header: 'Payments',
            enableSorting: false,
            cell: ({ row }) => (
              <StatusSwitch
                tone="destructive"
                activeLabel="Blocked"
                inactiveLabel="Allowed"
                checked={row.original.paymentBlocked}
                permission={ORG_SUPPLIERS.leEnrollments.paymentBlock}
                disabled={row.original.supplierPostingBlocked}
                disabledTip={POSTING_BLOCKED_CENTRALLY}
                isLoading={
                  setPaymentBlockedMutation.isPending &&
                  setPaymentBlockedMutation.variables?.legalEntityId === row.original.legalEntityId
                }
                onCheckedChange={(paymentBlocked) =>
                  setPaymentBlockedMutation.mutate({
                    supplierId,
                    legalEntityId: row.original.legalEntityId,
                    paymentBlocked,
                  })
                }
                ariaLabel={`Block payments to ${row.original.partyName} in ${row.original.legalEntityName}`}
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
                permission: ORG_SUPPLIERS.leEnrollments.edit,
                dialog: {
                  title: 'Edit Legal Entity Data',
                  description: `Update the payment term and preferred payment the supplier has in ${row.original.legalEntityName}.`,
                  className: 'max-w-2xl',
                  content: (close) => (
                    <EditLeEnrollmentForm enrollment={row.original} onSuccess={close} onCancel={close} />
                  ),
                },
              },
            ]}
          />
        ),
      },
    ],
    [supplierId, internal, setActiveMutation, setPostingBlockedMutation, setPaymentBlockedMutation],
  );

  const table = useDataTable({
    columns,
    slug: `commerce-org-supplier-${supplierId}-le-enrollments`,
    label: 'legal entity',
    query: tableQuery,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: ORG_SUPPLIER_LE_ENROLLMENTS_TABLE_KEY(supplierId) }),
  });

  const addButton = (
    <Button
      shortcut="n"
      size="sm"
      permission={ORG_SUPPLIERS.leEnrollments.add}
      startAdornment={<Plus className="size-4" />}
      onClick={addDialog.open}
    >
      Enroll in Legal Entity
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
            { id: 'defaultPaymentTermName', label: 'Payment term' },
            { id: 'bankAccountName', label: 'Pay-to account' },
          ],
          searchAll: true,
        }}
        filters={[
          <PaymentTermFilter
            key="defaultPaymentTermId"
            name="defaultPaymentTermId"
            label="Default Payment Term"
            multiple
          />,
          <SelectFilter
            key="preferredPaymentMethod"
            name="preferredPaymentMethod"
            label="Payment Method"
            options={PAYMENT_METHOD_OPTIONS}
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
            key="postingBlocked"
            name="postingBlocked"
            label="Posting"
            options={[
              { label: 'Blocked', value: 'true' },
              { label: 'Allowed', value: 'false' },
            ]}
          />,
          <SelectFilter
            key="paymentBlocked"
            name="paymentBlocked"
            label="Payments"
            options={[
              { label: 'Blocked', value: 'true' },
              { label: 'Allowed', value: 'false' },
            ]}
          />,
        ]}
        toolbarActions={{ actions: addButton }}
        emptyStateConfig={{
          icon: Landmark,
          title: 'Not enrolled in a legal entity',
          description: 'Add the supplier to a legal entity with the invoice and payment data it posts with there.',
          action: addButton,
        }}
      />
      <Dialog
        handle={addDialog}
        icon={Landmark}
        title="Enroll in Legal Entity"
        description="Enroll the supplier in a legal entity with the invoice and payment data it posts with there."
        className="max-w-2xl"
        content={(close) => (
          <EnrollInLegalEntityForm
            supplierId={supplierId}
            partyId={partyId}
            internal={internal}
            onSuccess={close}
            onCancel={close}
          />
        )}
      />
    </>
  );
};
