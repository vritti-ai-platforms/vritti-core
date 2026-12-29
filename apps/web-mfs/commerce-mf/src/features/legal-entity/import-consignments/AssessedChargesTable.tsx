import { LE_IMPORT_CONSIGNMENTS } from '@vritti/commerce-permissions/import-consignments';
import { Badge } from '@vritti/quantum-ui/Badge';
import type { CurrencyValue } from '@vritti/quantum-ui/currency';
import { type ColumnDef, CurrencyCell, DataTable, RowActions, useDataTable } from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDataDialog } from '@vritti/quantum-ui/hooks';
import { Pencil, ReceiptText, RotateCcw } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import { useSetAssessedCharge, useSetDeclaredValue } from '@/hooks/legal-entity/import-consignments';
import {
  type CustomsDeclaration,
  CustomsDeclarationStatusValues,
  type ImportConsignment,
} from '@/schemas/import-consignments';
import { AssessedAmountForm } from './forms/AssessedAmountForm';

interface AssessedRow {
  id: string;
  // The customs value of a line, or one charge on it
  charge: { id: string; isRecoverable: boolean } | null;
  lineId: string;
  itemName: string;
  name: string;
  base: CurrencyValue | null;
  calculated: CurrencyValue | null;
  assessed: CurrencyValue | null;
  isEntered: boolean;
}

interface AssessedChargesTableProps {
  consignment: Pick<ImportConsignment, 'id' | 'currencyCode'>;
  declaration: CustomsDeclaration;
}

// The customs value and every charge on every line of a declaration: what they work out to beside what customs assessed,
// which a draft takes by hand
export const AssessedChargesTable: React.FC<AssessedChargesTableProps> = ({ consignment, declaration }) => {
  const editDialog = useDataDialog<AssessedRow>();
  const valueMutation = useSetDeclaredValue();
  const chargeMutation = useSetAssessedCharge();
  const isDraft = declaration.status === CustomsDeclarationStatusValues.DRAFT;
  const openEdit = editDialog.open;
  const setValue = valueMutation.mutateAsync;
  const setCharge = chargeMutation.mutateAsync;

  const rows = useMemo<AssessedRow[]>(
    () =>
      declaration.lines.flatMap((line) => [
        {
          id: line.id,
          charge: null,
          lineId: line.id,
          itemName: line.inventoryItemName,
          name: 'Customs Value',
          base: null,
          calculated: line.calculatedValue,
          assessed: line.customsValue,
          isEntered: line.isValueChanged,
        },
        ...line.charges.map((charge) => ({
          id: charge.id,
          charge: { id: charge.id, isRecoverable: charge.isRecoverable },
          lineId: line.id,
          itemName: line.inventoryItemName,
          name: charge.name,
          base: charge.base,
          calculated: charge.calculatedAmount,
          assessed: charge.assessedAmount,
          isEntered: charge.isAmountChanged,
        })),
      ]),
    [declaration.lines],
  );

  const columns = useMemo<ColumnDef<AssessedRow>[]>(() => {
    const follow = (row: AssessedRow) => {
      const ref = { consignmentId: consignment.id, declarationId: declaration.id };
      return row.charge
        ? setCharge({ ...ref, chargeId: row.charge.id, assessedAmount: null })
        : setValue({ ...ref, lineId: row.lineId, customsValue: null });
    };
    return [
      { accessorKey: 'itemName', header: 'Item', meta: { grow: true } },
      {
        accessorKey: 'name',
        header: 'Charge',
        cell: ({ row }) => (
          <span className="flex items-center gap-2">
            {row.original.name}
            {row.original.charge?.isRecoverable && <Badge variant="info">Recoverable</Badge>}
          </span>
        ),
      },
      { accessorKey: 'base', header: 'Charged On', cell: ({ row }) => <CurrencyCell value={row.original.base} /> },
      {
        accessorKey: 'calculated',
        header: 'Worked Out',
        cell: ({ row }) => <CurrencyCell value={row.original.calculated} />,
      },
      {
        accessorKey: 'assessed',
        header: 'Assessed',
        cell: ({ row }) => (
          <span className="flex items-center gap-2">
            <CurrencyCell value={row.original.assessed} />
            {row.original.isEntered && <Badge variant="secondary">Entered</Badge>}
          </span>
        ),
      },
      ...(isDraft
        ? [
            {
              id: 'actions',
              header: '',
              enableHiding: false,
              cell: ({ row }) => (
                <RowActions
                  actions={[
                    {
                      id: 'edit',
                      icon: Pencil,
                      label: 'Enter Amount',
                      permission: LE_IMPORT_CONSIGNMENTS.declarations.edit,
                      onClick: () => openEdit(row.original),
                    },
                    {
                      id: 'follow',
                      icon: RotateCcw,
                      label: 'Use Worked Out Amount',
                      permission: LE_IMPORT_CONSIGNMENTS.declarations.edit,
                      hidden: !row.original.isEntered,
                      onClick: () => void follow(row.original),
                    },
                  ]}
                />
              ),
            } satisfies ColumnDef<AssessedRow>,
          ]
        : []),
    ];
  }, [consignment.id, declaration.id, isDraft, openEdit, setCharge, setValue]);

  const chargesTable = useDataTable({
    columns,
    query: { data: { result: rows, count: rows.length } },
    slug: 'commerce-le-customs-declaration-charges',
    label: 'charge',
    enableRowSelection: false,
    enableSorting: false,
  });

  return (
    <>
      <DataTable
        table={chargesTable}
        mode="compact"
        permission={LE_IMPORT_CONSIGNMENTS.declarations.view}
        emptyStateConfig={{
          icon: ReceiptText,
          title: 'No charges',
          description: 'Add what the country charges under Import Rules, then edit the draft to work it out again.',
        }}
      />
      <Dialog
        handle={editDialog}
        icon={Pencil}
        title={(row) => `${row.name} of ${row.itemName}`}
        description={(row) =>
          row.charge
            ? 'What customs charged. Charges based on it keep their own amounts.'
            : 'What customs took the goods to be worth. The charges on it are worked out again.'
        }
        render={(close, row) => (
          <AssessedAmountForm
            consignment={consignment}
            declarationId={declaration.id}
            target={row.charge ? { chargeId: row.charge.id } : { lineId: row.lineId }}
            amount={row.assessed}
            onSuccess={close}
            onCancel={close}
          />
        )}
      />
    </>
  );
};
