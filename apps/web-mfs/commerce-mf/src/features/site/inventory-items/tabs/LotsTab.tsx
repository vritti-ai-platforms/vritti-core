import { useQueryClient } from '@tanstack/react-query';
import { Badge } from '@vritti/quantum-ui/Badge';
import { type ColumnDef, DataTable, DateCell, StringCell, useDataTable } from '@vritti/quantum-ui/DataTable';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { Layers } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import { StockQuantityText } from '@/components/inventory-items/StockQuantityText';
import { INVENTORY_ITEM_LOTS_KEY, useInventoryItemLotsTable } from '@/hooks/site/inventory-items';
import type { InventoryItemLotData, InventoryItemLotStatus } from '@/schemas/inventory-item-lots';

interface LotsTabProps {
  inventoryItemId: string;
}

function getLotStatus(expiryDate: string): InventoryItemLotStatus {
  const diffMs = new Date(expiryDate).getTime() - Date.now();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return 'EXPIRED';
  if (diffDays <= 7) return 'EXPIRING_SOON';
  return 'FRESH';
}

const STATUS_CONFIG: Record<
  InventoryItemLotStatus,
  { label: string; variant: 'default' | 'secondary' | 'outline' | 'destructive' | 'ghost' }
> = {
  EXPIRED: { label: 'Expired', variant: 'destructive' },
  EXPIRING_SOON: { label: 'Expiring Soon', variant: 'secondary' },
  FRESH: { label: 'Fresh', variant: 'default' },
};

export const LotsTab: React.FC<LotsTabProps> = ({ inventoryItemId }) => {
  const queryClient = useQueryClient();
  const fmt = useFormatters();
  const inventoryItemLotsTableQuery = useInventoryItemLotsTable(inventoryItemId);

  const columns = useMemo<ColumnDef<InventoryItemLotData>[]>(
    () => [
      {
        accessorKey: 'lotNumber',
        header: 'Lot #',
        cell: ({ row }) => <StringCell value={row.original.lotNumber} mono />,
        enableSorting: true,
      },
      {
        accessorKey: 'manufacturingDate',
        header: 'Mfg. Date',
        cell: ({ row }) => <DateCell value={row.original.manufacturingDate} className="font-mono" />,
        enableSorting: true,
      },
      {
        accessorKey: 'expiryDate',
        header: 'Expiry Date',
        cell: ({ row }) => {
          const status = getLotStatus(row.original.expiryDate);
          const colorClass =
            status === 'EXPIRED' ? 'text-destructive-ink' : status === 'EXPIRING_SOON' ? 'text-warning-ink' : '';
          return <DateCell value={row.original.expiryDate} className={`font-mono ${colorClass}`} />;
        },
        enableSorting: true,
      },
      {
        accessorKey: 'stockedQuantity',
        header: 'Stocked',
        cell: ({ row }) => (
          <StockQuantityText
            quantity={row.original.display.stockedQuantity}
            packQty={row.original.packQty}
            packUomSymbol={row.original.size?.uomSymbol}
          />
        ),
      },
      {
        accessorKey: 'reservedQuantity',
        header: 'Reserved',
        cell: ({ row }) => (
          <span className="font-mono">{fmt.quantity(row.original.display.reservedQuantity).primary}</span>
        ),
      },
      {
        accessorKey: 'availableQuantity',
        header: 'Available',
        cell: ({ row }) => (
          <span className="font-mono font-semibold">
            {fmt.quantity(row.original.display.availableQuantity).primary}
          </span>
        ),
      },
      {
        id: 'status',
        header: 'Status',
        cell: ({ row }) => {
          const status = getLotStatus(row.original.expiryDate);
          const config = STATUS_CONFIG[status];
          return <Badge variant={config.variant}>{config.label}</Badge>;
        },
      },
    ],
    [fmt],
  );

  const inventoryItemLotsTable = useDataTable({
    columns,
    query: inventoryItemLotsTableQuery,
    slug: `inventory-item-${inventoryItemId}-lots`,
    label: 'lot',
    enableRowSelection: false,
    enableSorting: true,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: [...INVENTORY_ITEM_LOTS_KEY(inventoryItemId)] }),
  });

  return (
    <DataTable
      table={inventoryItemLotsTable}
      mode="tab"
      emptyStateConfig={{
        icon: Layers,
        title: 'No lots',
        description: 'Lots are created when goods with lot tracking are received or opening stock is added.',
      }}
    />
  );
};
