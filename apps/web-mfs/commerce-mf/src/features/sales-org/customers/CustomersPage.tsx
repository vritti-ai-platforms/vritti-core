import { useQueryClient } from '@tanstack/react-query';
import { SO_CUSTOMERS } from '@vritti/commerce-permissions/customers';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import { type ColumnDef, DataTable, RowActions, useDataTable } from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { Ban, CircleCheck, Pencil, Plus, Trash2, Users } from 'lucide-react';
import { useMemo } from 'react';
import {
  SO_CUSTOMERS_TABLE_KEY,
  useCustomersTable,
  useDeleteCustomer,
  useSetCustomerBlocked,
} from '@/hooks/sales-org/customers';
import {
  CUSTOMER_PARTY_TYPE_LABEL,
  CUSTOMER_TAX_LIABILITY_LABEL,
  type CustomerData,
  CustomerTaxLiabilityValues,
} from '@/schemas/customers';
import { AddCustomerDialog, BlockCustomerDialog, EditCustomerDialog } from './forms/CustomerDialog';

// The people and companies this sales organization sells to through each of its channels
export const CustomersPage = () => {
  const queryClient = useQueryClient();
  const tableQuery = useCustomersTable();
  const addDialog = useDialog();
  const unblockMutation = useSetCustomerBlocked();
  const deleteMutation = useDeleteCustomer();

  const columns = useMemo<ColumnDef<CustomerData>[]>(
    () => [
      { accessorKey: 'partyName', header: 'Customer', enableSorting: true },
      {
        accessorKey: 'partyType',
        header: 'Type',
        cell: ({ row }) => CUSTOMER_PARTY_TYPE_LABEL[row.original.partyType],
        enableSorting: true,
      },
      { accessorKey: 'distributionChannelName', header: 'Channel', enableSorting: false },
      {
        accessorKey: 'paymentTermName',
        header: 'Payment Term',
        cell: ({ row }) => (row.original.paymentTermName === null ? '—' : row.original.paymentTermName),
        enableSorting: true,
      },
      {
        accessorKey: 'taxLiability',
        header: 'Tax',
        cell: ({ row }) =>
          row.original.taxLiability === CustomerTaxLiabilityValues.EXEMPT ? (
            <Badge variant="warning">{CUSTOMER_TAX_LIABILITY_LABEL.EXEMPT}</Badge>
          ) : (
            CUSTOMER_TAX_LIABILITY_LABEL.LIABLE
          ),
        enableSorting: true,
      },
      {
        accessorKey: 'isBlocked',
        header: 'Status',
        cell: ({ row }) =>
          row.original.isBlocked ? (
            <Badge variant="destructive">Blocked</Badge>
          ) : (
            <Badge variant="success">Selling</Badge>
          ),
        enableSorting: true,
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => {
          const customer = row.original;
          return (
            <RowActions
              actions={[
                {
                  id: 'edit',
                  icon: Pencil,
                  label: 'Edit',
                  permission: SO_CUSTOMERS.edit,
                  dialog: {
                    title: `Edit ${customer.partyName}`,
                    description: 'The terms this customer is sold to on.',
                    content: (close) => <EditCustomerDialog customer={customer} onSuccess={close} onCancel={close} />,
                  },
                },
                customer.isBlocked
                  ? {
                      id: 'unblock',
                      icon: CircleCheck,
                      label: 'Unblock',
                      permission: SO_CUSTOMERS.block,
                      confirm: {
                        title: `Sell to ${customer.partyName} again?`,
                        description: `Blocked because: ${customer.blockReason}`,
                        confirmLabel: 'Unblock',
                      },
                      onClick: () => unblockMutation.mutateAsync({ id: customer.id, isBlocked: false }),
                    }
                  : {
                      id: 'block',
                      icon: Ban,
                      label: 'Block',
                      variant: 'destructive' as const,
                      permission: SO_CUSTOMERS.block,
                      dialog: {
                        title: `Block ${customer.partyName}`,
                        description: 'A blocked customer cannot check out or be put on a new order.',
                        content: (close) => (
                          <BlockCustomerDialog customer={customer} onSuccess={close} onCancel={close} />
                        ),
                      },
                    },
                {
                  id: 'remove',
                  icon: Trash2,
                  label: 'Remove',
                  variant: 'destructive',
                  permission: SO_CUSTOMERS.delete,
                  confirm: {
                    title: `Remove ${customer.partyName}?`,
                    description: `${customer.partyName} will no longer be a customer through ${customer.distributionChannelName}.`,
                    confirmLabel: 'Remove',
                    variant: 'destructive',
                  },
                  onClick: () => deleteMutation.mutateAsync(customer.id),
                },
              ]}
            />
          );
        },
        enableSorting: false,
        enableHiding: false,
      },
    ],
    [unblockMutation.mutateAsync, deleteMutation.mutateAsync],
  );

  const table = useDataTable({
    columns,
    slug: 'commerce-so-customers',
    label: 'customer',
    query: tableQuery,
    enableRowSelection: false,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: SO_CUSTOMERS_TABLE_KEY }),
  });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Customers"
        description="The people and companies this sales organization sells to through each channel."
      />

      <DataTable
        table={table}
        permission={SO_CUSTOMERS.view}
        searchConfig={{ columns: [{ id: 'partyName', label: 'Customer' }], searchAll: true }}
        toolbarActions={{
          actions: (
            <Button
              shortcut="n"
              size="sm"
              startAdornment={<Plus className="size-4" />}
              onClick={addDialog.open}
              permission={SO_CUSTOMERS.add}
            >
              Add Customer
            </Button>
          ),
        }}
        emptyStateConfig={{
          icon: Users,
          title: 'No customers',
          description: 'Add the companies and people this sales organization sells to.',
          action: (
            <Button startAdornment={<Plus className="size-4" />} onClick={addDialog.open} permission={SO_CUSTOMERS.add}>
              Add Customer
            </Button>
          ),
        }}
      />

      <Dialog
        handle={addDialog}
        icon={Users}
        title="Add Customer"
        description="A company or a person is a customer once per channel."
        content={(close) => <AddCustomerDialog onSuccess={close} onCancel={close} />}
      />
    </div>
  );
};
