import { useQueryClient } from '@tanstack/react-query';
import { ORG_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { Button } from '@vritti/quantum-ui/Button';
import { type ColumnDef, DataTable, StringCell, useDataTable } from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { SelectFilter } from '@vritti/quantum-ui/Select';
import { StatusSwitch } from '@vritti/quantum-ui/StatusSwitch';
import { Landmark, Plus } from 'lucide-react';
import { useMemo } from 'react';
import { ORG_SUPPLIER_LEGAL_ENTITIES_TABLE_KEY, useSupplierLegalEntitiesTable } from '@/hooks/organization/suppliers';
import {
  type OrgSupplierLegalEntity,
  SUPPLIER_PAYMENT_METHOD_LABELS,
  SUPPLIER_PAYMENT_METHOD_OPTIONS,
} from '@/schemas/supplier-legal-entities';
import { LegalEntityFilter } from '@/selectors/legal-entity';
import { PaymentTermFilter } from '@/selectors/payment-term';
import { AddToLegalEntityForm } from './forms/AddToLegalEntityForm';

interface LegalEntitiesTabProps {
  supplierId: string;
  partyId: string;
}

const SET_IN_LEGAL_ENTITY = "Set in the legal entity's Suppliers";

// The legal entities a supplier is extended to and its invoice and payment data in each. The organization adds the
// supplier to a legal entity with its first data; from then on the data is that legal entity's own to change
export const LegalEntitiesTab = ({ supplierId, partyId }: LegalEntitiesTabProps) => {
  const queryClient = useQueryClient();
  const tableQuery = useSupplierLegalEntitiesTable(supplierId);
  const addDialog = useDialog();

  const columns = useMemo<ColumnDef<OrgSupplierLegalEntity>[]>(
    () => [
      {
        accessorKey: 'legalEntityName',
        header: 'Legal Entity',
        enableSorting: false,
        cell: ({ row }) => <StringCell value={row.original.legalEntityName} />,
      },
      {
        accessorKey: 'defaultPaymentTermName',
        header: 'Default Payment Term',
        cell: ({ row }) => <StringCell value={row.original.defaultPaymentTermName} />,
      },
      {
        accessorKey: 'defaultPaymentMethod',
        header: 'Payment Method',
        cell: ({ row }) => {
          const method = row.original.defaultPaymentMethod;
          return <StringCell value={method ? SUPPLIER_PAYMENT_METHOD_LABELS[method] : null} />;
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
              {row.original.bankName && <span className="text-xs text-muted-foreground">{row.original.bankName}</span>}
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
            disabledTip={SET_IN_LEGAL_ENTITY}
            onCheckedChange={() => undefined}
            ariaLabel={`${row.original.partyName} active in ${row.original.legalEntityName}`}
          />
        ),
      },
      {
        accessorKey: 'postingBlocked',
        header: 'Posting',
        cell: ({ row }) => (
          <StatusSwitch
            tone="destructive"
            activeLabel="Blocked"
            inactiveLabel="Allowed"
            checked={row.original.postingBlocked}
            disabled
            disabledTip={SET_IN_LEGAL_ENTITY}
            onCheckedChange={() => undefined}
            ariaLabel={`Posting for ${row.original.partyName} in ${row.original.legalEntityName}`}
          />
        ),
      },
      {
        accessorKey: 'paymentBlocked',
        header: 'Payments',
        cell: ({ row }) => (
          <StatusSwitch
            tone="destructive"
            activeLabel="Blocked"
            inactiveLabel="Allowed"
            checked={row.original.paymentBlocked}
            disabled
            disabledTip={SET_IN_LEGAL_ENTITY}
            onCheckedChange={() => undefined}
            ariaLabel={`Payments to ${row.original.partyName} in ${row.original.legalEntityName}`}
          />
        ),
      },
    ],
    [],
  );

  const table = useDataTable({
    columns,
    slug: `commerce-org-supplier-${supplierId}-legal-entities`,
    label: 'legal entity',
    query: tableQuery,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: ORG_SUPPLIER_LEGAL_ENTITIES_TABLE_KEY(supplierId) }),
  });

  const addButton = (
    <Button
      size="sm"
      permission={ORG_SUPPLIERS.legalEntities.add}
      startAdornment={<Plus className="size-4" />}
      onClick={addDialog.open}
    >
      Add to Legal Entity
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
          <LegalEntityFilter key="legalEntityId" multiple />,
          <PaymentTermFilter
            key="defaultPaymentTermId"
            name="defaultPaymentTermId"
            label="Default Payment Term"
            multiple
          />,
          <SelectFilter
            key="defaultPaymentMethod"
            name="defaultPaymentMethod"
            label="Payment Method"
            options={SUPPLIER_PAYMENT_METHOD_OPTIONS}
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
          title: 'Not extended to a legal entity',
          description: 'Add the supplier to a legal entity with the invoice and payment data it posts with there.',
          action: addButton,
        }}
      />
      <Dialog
        handle={addDialog}
        icon={Landmark}
        title="Add to Legal Entity"
        description="Extend the supplier to a legal entity with the invoice and payment data it posts with there."
        className="max-w-2xl"
        content={(close) => (
          <AddToLegalEntityForm supplierId={supplierId} partyId={partyId} onSuccess={close} onCancel={close} />
        )}
      />
    </>
  );
};
