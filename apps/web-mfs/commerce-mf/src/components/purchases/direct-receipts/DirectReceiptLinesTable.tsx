import type { CurrencyValue } from '@vritti/quantum-ui/currency';
import { type ColumnDef, DataTable, NumberCell, RowActions, useDataTable } from '@vritti/quantum-ui/DataTable';
import { Typography } from '@vritti/quantum-ui/Typography';
import { PackagePlus, Pencil, Trash2 } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import { UnitPriceText } from '@/components/prices/UnitPriceText';
import type { ContentPrice } from '@/schemas/batch-size';

export interface DirectReceiptTableLine {
  inventoryItemName?: string;
  purchaseNumber?: string;
  uomSymbol?: string;
  uomQty: number;
  unitPrice?: CurrencyValue;
  contentPrice?: ContentPrice | null;
}

interface DirectReceiptLineRow {
  index: number;
  line: DirectReceiptTableLine;
}

interface DirectReceiptLinesTableProps {
  lines: DirectReceiptTableLine[];
  isLoading: boolean;
  permission: string;
  renderEdit: (index: number, close: () => void) => React.ReactNode;
  onRemove: (index: number) => void;
  toolbarAction: React.ReactNode;
}

// The receipt's lines: the item each receives and the purchase it is for, the quantity in the allocation's unit and the
// price it is ordered at
export const DirectReceiptLinesTable: React.FC<DirectReceiptLinesTableProps> = ({
  lines,
  isLoading,
  permission,
  renderEdit,
  onRemove,
  toolbarAction,
}) => {
  const rows = useMemo<DirectReceiptLineRow[]>(() => lines.map((line, index) => ({ index, line })), [lines]);

  const columns = useMemo<ColumnDef<DirectReceiptLineRow>[]>(
    () => [
      {
        id: 'item',
        header: 'Item',
        meta: { grow: true },
        cell: ({ row }) => (
          <span className="flex flex-col">
            <span>{row.original.line.inventoryItemName}</span>
            <Typography variant="caption" intent="muted">
              {row.original.line.purchaseNumber}
            </Typography>
          </span>
        ),
      },
      {
        id: 'uomQty',
        header: 'Qty',
        cell: ({ row }) => (
          <span className="flex items-baseline gap-1">
            <NumberCell value={row.original.line.uomQty} />
            {row.original.line.uomSymbol && (
              <Typography variant="caption" intent="muted">
                {row.original.line.uomSymbol}
              </Typography>
            )}
          </span>
        ),
      },
      {
        id: 'unitPrice',
        header: 'Unit Price',
        cell: ({ row }) => (
          <UnitPriceText unitPrice={row.original.line.unitPrice} contentPrice={row.original.line.contentPrice} />
        ),
      },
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
                label: 'Edit',
                permission,
                dialog: {
                  title: 'Edit Line',
                  description: 'Change what the line receives.',
                  className: 'max-w-2xl',
                  content: (close) => renderEdit(row.original.index, close),
                },
              },
              {
                id: 'remove',
                icon: Trash2,
                label: 'Remove',
                variant: 'destructive',
                permission,
                onClick: () => onRemove(row.original.index),
              },
            ]}
          />
        ),
      },
    ],
    [permission, renderEdit, onRemove],
  );

  const linesTable = useDataTable({
    columns,
    query: { data: { result: rows, count: rows.length }, isLoading },
    slug: 'commerce-purchase-direct-receipt-lines',
    label: 'line',
    enableRowSelection: false,
    enableSorting: false,
  });

  return (
    <DataTable
      table={linesTable}
      mode="compact"
      toolbarActions={{ actions: toolbarAction }}
      emptyStateConfig={{
        icon: PackagePlus,
        title: 'No lines yet',
        description: 'Add a line for each item that arrived.',
        action: toolbarAction,
      }}
    />
  );
};
