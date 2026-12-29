import { LE_IMPORT_CONSIGNMENTS } from '@vritti/commerce-permissions/import-consignments';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import {
  type ColumnDef,
  CurrencyCell,
  DataTable,
  DateCell,
  RowActions,
  StringCell,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDataDialog, useDialog } from '@vritti/quantum-ui/hooks';
import { Eye, FileCheck2, Pencil, Plus, Stamp, Trash2, Wallet } from 'lucide-react';
import type React from 'react';
import { useMemo, useState } from 'react';
import {
  useCustomsDeclarations,
  useDeleteCustomsDeclaration,
  usePostCustomsDeclaration,
} from '@/hooks/legal-entity/import-consignments';
import {
  type CustomsDeclaration,
  CustomsDeclarationStatusValues,
  CustomsDutyPayerValues,
  customsDeclarationStatusConfig,
  type ImportConsignment,
} from '@/schemas/import-consignments';
import { AssessedChargesTable } from '../AssessedChargesTable';
import { CustomsDeclarationForm } from '../forms/CustomsDeclarationForm';
import { DutyPaymentForm } from '../forms/DutyPaymentForm';

interface DeclarationsTabProps {
  consignment: ImportConsignment;
}

// A consignment's customs declarations, the latest first, and what customs charged on the one shown
export const DeclarationsTab: React.FC<DeclarationsTabProps> = ({ consignment }) => {
  const declarationsQuery = useCustomsDeclarations(consignment.id);
  const createDialog = useDialog();
  const editDialog = useDataDialog<CustomsDeclaration>();
  const paymentDialog = useDataDialog<CustomsDeclaration>();
  const postMutation = usePostCustomsDeclaration();
  const deleteMutation = useDeleteCustomsDeclaration();
  const [shownId, setShownId] = useState<string>();
  const declarations = declarationsQuery.data;
  const shown = declarations?.find((declaration) => declaration.id === shownId) ?? declarations?.[0];
  const hasDraft = !!declarations?.some(({ status }) => status === CustomsDeclarationStatusValues.DRAFT);
  const isAssessed = consignment.declarationNumber !== null;
  const openEdit = editDialog.open;
  const openPayment = paymentDialog.open;
  const postDeclaration = postMutation.mutateAsync;
  const deleteDeclaration = deleteMutation.mutateAsync;

  const columns = useMemo<ColumnDef<CustomsDeclaration>[]>(
    () => [
      {
        accessorKey: 'declarationNumber',
        header: 'Declaration',
        cell: ({ row }) => (
          <span className="flex items-center gap-2">
            <StringCell value={row.original.declarationNumber} mono />
            {row.original.amendsId !== null && <Badge variant="outline">Amendment</Badge>}
          </span>
        ),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => {
          const { label, variant } = customsDeclarationStatusConfig[row.original.status];
          return <Badge variant={variant}>{label}</Badge>;
        },
      },
      {
        accessorKey: 'declarationDate',
        header: 'Date',
        cell: ({ row }) => <DateCell value={row.original.declarationDate} />,
      },
      {
        accessorKey: 'customsValue',
        header: 'Customs Value',
        cell: ({ row }) => <CurrencyCell value={row.original.customsValue} />,
      },
      {
        accessorKey: 'totalAmount',
        header: 'Charged',
        cell: ({ row }) => <CurrencyCell value={row.original.totalAmount} />,
      },
      {
        accessorKey: 'recoverableAmount',
        header: 'Recoverable',
        cell: ({ row }) => <CurrencyCell value={row.original.recoverableAmount} />,
      },
      {
        accessorKey: 'paidBy',
        header: 'Paid By',
        cell: ({ row }) => (row.original.agentSupplierName === null ? 'Us' : row.original.agentSupplierName),
      },
      { accessorKey: 'paidOn', header: 'Paid On', cell: ({ row }) => <DateCell value={row.original.paidOn} /> },
      {
        id: 'actions',
        header: '',
        enableHiding: false,
        cell: ({ row }) => {
          const declaration = row.original;
          const isDraft = declaration.status === CustomsDeclarationStatusValues.DRAFT;
          const ref = { consignmentId: consignment.id, declarationId: declaration.id };
          const isIncomplete = declaration.customsValue === null || declaration.totalAmount === null;
          return (
            <RowActions
              actions={[
                { id: 'view', icon: Eye, label: 'View Charges', onClick: () => setShownId(declaration.id) },
                {
                  id: 'post',
                  icon: Stamp,
                  label: 'Post',
                  permission: LE_IMPORT_CONSIGNMENTS.declarations.post,
                  hidden: !isDraft,
                  disabled: isIncomplete,
                  disabledTip: 'Enter the customs value and every charge customs assessed first.',
                  confirm: {
                    title: `Post ${declaration.declarationNumber}?`,
                    description:
                      'It becomes what customs assessed: the import is cleared and stock already received takes the difference. Later changes need an amendment.',
                    confirmLabel: 'Post',
                  },
                  onClick: () => postDeclaration(ref),
                },
                {
                  id: 'edit',
                  icon: Pencil,
                  label: 'Edit',
                  permission: LE_IMPORT_CONSIGNMENTS.declarations.edit,
                  hidden: !isDraft,
                  onClick: () => openEdit(declaration),
                },
                {
                  id: 'payment',
                  icon: Wallet,
                  label: 'Record Payment',
                  permission: LE_IMPORT_CONSIGNMENTS.declarations.edit,
                  hidden: isDraft || declaration.paidBy !== CustomsDutyPayerValues.IMPORTER,
                  onClick: () => openPayment(declaration),
                },
                {
                  id: 'delete',
                  icon: Trash2,
                  label: 'Delete',
                  variant: 'destructive',
                  permission: LE_IMPORT_CONSIGNMENTS.declarations.delete,
                  hidden: !isDraft,
                  confirm: {
                    title: `Delete ${declaration.declarationNumber}?`,
                    description: 'The draft is removed with everything entered on it.',
                    confirmLabel: 'Delete',
                    variant: 'destructive',
                  },
                  onClick: () => deleteDeclaration(ref),
                },
              ]}
            />
          );
        },
      },
    ],
    [consignment.id, openEdit, openPayment, postDeclaration, deleteDeclaration],
  );

  const declarationsTable = useDataTable({
    columns,
    query: {
      data: declarations && { result: declarations, count: declarations.length },
      isLoading: declarationsQuery.isLoading,
      isFetching: declarationsQuery.isFetching,
    },
    slug: 'commerce-le-customs-declarations',
    label: 'customs declaration',
    enableRowSelection: false,
    enableSorting: false,
  });

  const addLabel = isAssessed ? 'Add Amendment' : 'Add Declaration';
  const addAction = (
    <Button
      shortcut="n"
      size="sm"
      permission={LE_IMPORT_CONSIGNMENTS.declarations.add}
      startAdornment={<Plus className="size-4" />}
      disabled={hasDraft}
      disabledTip="Post or delete the open draft first."
      onClick={createDialog.open}
    >
      {addLabel}
    </Button>
  );

  return (
    <div className="flex flex-col gap-6">
      <DataTable
        table={declarationsTable}
        mode="compact"
        permission={LE_IMPORT_CONSIGNMENTS.declarations.view}
        selectedRowId={shown?.id}
        toolbarActions={{ actions: addAction }}
        emptyStateConfig={{
          icon: FileCheck2,
          title: 'No customs declaration',
          description: 'Add it once the goods are declared. It starts from the duty worked out by the import rules.',
          action: addAction,
        }}
      />
      {shown && <AssessedChargesTable consignment={consignment} declaration={shown} />}
      <Dialog
        handle={createDialog}
        icon={FileCheck2}
        title={addLabel}
        className="max-w-2xl"
        description={
          isAssessed
            ? 'What customs assessed again. The posted declaration stays in force until this one is posted.'
            : 'It starts as a draft with the duty worked out for its date.'
        }
        content={(close) => <CustomsDeclarationForm consignment={consignment} onSuccess={close} onCancel={close} />}
      />
      <Dialog
        handle={editDialog}
        icon={Pencil}
        title={(declaration) => declaration.declarationNumber}
        className="max-w-2xl"
        description="It is worked out again; amounts entered by hand stay."
        render={(close, declaration) => (
          <CustomsDeclarationForm
            consignment={consignment}
            declaration={declaration}
            onSuccess={close}
            onCancel={close}
          />
        )}
      />
      <Dialog
        handle={paymentDialog}
        icon={Wallet}
        title={(declaration) => `Payment of ${declaration.declarationNumber}`}
        description="When and under which reference customs was paid."
        render={(close, declaration) => (
          <DutyPaymentForm
            consignmentId={consignment.id}
            declaration={declaration}
            onSuccess={close}
            onCancel={close}
          />
        )}
      />
    </div>
  );
};
