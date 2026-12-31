import { useQueryClient } from '@tanstack/react-query';
import { SITE_STOCK_ADJUSTMENTS } from '@vritti/commerce-permissions/stock-adjustments';
import { Button } from '@vritti/quantum-ui/Button';
import {
  type ColumnDef,
  CompactTableSkeleton,
  DataTable,
  RowActions,
  StringCell,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { DetailField, DetailHeader, DetailSection } from '@vritti/quantum-ui/DetailField';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { Empty } from '@vritti/quantum-ui/Empty';
import { useConfirm, useDialog, useFormatters } from '@vritti/quantum-ui/hooks';
import { PageContentDetails } from '@vritti/quantum-ui/PageContent';
import { Skeleton } from '@vritti/quantum-ui/Skeleton';
import { ValueFilter } from '@vritti/quantum-ui/ValueFilter';
import { Boxes, ClipboardList, ClipboardMinus, Eye, Pencil, Plus, Trash2 } from 'lucide-react';
import { useMemo } from 'react';
import { BatchSizeText } from '@/components/inventory-items/BatchSizeText';
import { useBatchUnit } from '@/components/inventory-items/useBatchUnit';
import {
  STOCK_ADJUSTMENT_LINES_BY_LOT_TABLE_KEY,
  useDeleteStockAdjustmentLot,
  useRemoveStockAdjustmentLine,
  useStockAdjustmentLinesByLotTable,
  useStockAdjustmentLotDetail,
} from '@/hooks/site/stock-adjustments';
import { UomSizeKindValues } from '@/schemas/batch-size';
import {
  type InventoryTracking,
  InventoryTrackingValues,
  type StockAdjustmentLineData,
  type StockAdjustmentLotDetailData,
} from '@/schemas/stock-adjustments';
import { UomFilter } from '@/selectors/uom';
import { AddOpeningLineForm } from '../../forms/opening/AddOpeningLineForm';
import { EditLotDialog } from '../../forms/opening/EditLotDialog';
import { EditOpeningLineForm } from '../../forms/opening/EditOpeningLineForm';
import { LineQuantity } from '../LineQuantity';

interface LotDetailPanelProps {
  adjustmentId: string;
  inventoryItemId: string;
  primaryUomId: string;
  lotId: string | null;
  tracking: InventoryTracking;
  isDraft: boolean;
  selectedLineId?: string | null;
  onSelectLine?: (lineId: string | null) => void;
  onLotRemoved?: () => void;
}

export const LotDetailPanel = ({ lotId, ...rest }: LotDetailPanelProps) => {
  const { data: lot, isLoading, isError, refetch } = useStockAdjustmentLotDetail(rest.adjustmentId, lotId);

  return (
    <PageContentDetails
      isLoading={isLoading}
      loadingContent={<LotDetailPanelSkeleton />}
      isError={isError}
      errorTitle="Couldn't load this lot"
      onRetry={refetch}
      isEmpty={!lot}
      emptyState={<Empty icon={<Boxes />} title="No lot selected" description="Select a lot from the left panel." />}
    >
      {lot ? <LotDetailContent {...rest} lot={lot} /> : null}
    </PageContentDetails>
  );
};

function LotDetailPanelSkeleton() {
  return (
    <div className="space-y-6">
      {/* Header group: title row + stat plate (mirrors LotDetailContent's `space-y-5` wrapper) */}

      {/* Title row: lot number left, action buttons right */}
      <div className="flex items-center justify-between gap-4">
        <Skeleton className="h-6 w-24" />
        <div className="flex items-center gap-2">
          <Skeleton className="h-8 w-24 rounded-md" />
          <Skeleton className="h-8 w-32 rounded-md" />
        </div>
      </div>

      {/* Stat plate: bordered + divided strip with 4 label/value cells */}
      <DetailSection>
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            // biome-ignore lint/suspicious/noArrayIndexKey: <static skeleton list>
            key={`lot-stat-${i}`}
            className="space-y-1.5 px-4 py-2"
          >
            <Skeleton className="h-3 w-10" />
            <Skeleton className="h-4 w-20" />
          </div>
        ))}
      </DetailSection>

      {/* DataTable toolbar: Add Line anchored right */}
      <div className="flex items-center justify-end">
        <Skeleton className="h-8 w-28 rounded-md" />
      </div>

      {/* Compact DataTable placeholder: Location / Path / Quantity + row actions */}
      <CompactTableSkeleton
        rows={5}
        actions
        columns={[
          { headerWidth: 'w-20', cellWidth: 'w-28' },
          { headerWidth: 'w-12', cellWidth: 'w-44' },
          { headerWidth: 'w-16', cellWidth: 'w-16' },
        ]}
      />
    </div>
  );
}

interface LotDetailContentProps {
  adjustmentId: string;
  inventoryItemId: string;
  primaryUomId: string;
  tracking: InventoryTracking;
  isDraft: boolean;
  selectedLineId?: string | null;
  onSelectLine?: (lineId: string | null) => void;
  onLotRemoved?: () => void;
  lot: StockAdjustmentLotDetailData;
}

const LotDetailContent = ({
  adjustmentId,
  inventoryItemId,
  primaryUomId,
  tracking,
  isDraft,
  selectedLineId,
  onSelectLine,
  onLotRemoved,
  lot,
}: LotDetailContentProps) => {
  const confirm = useConfirm();
  const fmt = useFormatters();
  const queryClient = useQueryClient();
  const batchUnit = useBatchUnit(inventoryItemId);
  const editLotDialog = useDialog();
  const addLineDialog = useDialog();

  const stockAdjustmentLinesByLotTableQuery = useStockAdjustmentLinesByLotTable(adjustmentId, lot.id);

  const deleteLotMutation = useDeleteStockAdjustmentLot(adjustmentId, {
    onSuccess: () => onLotRemoved?.(),
  });
  const removeLineMutation = useRemoveStockAdjustmentLine(adjustmentId);

  const isSerial = tracking === InventoryTrackingValues.SERIAL || tracking === InventoryTrackingValues.LOT_SERIAL;

  const columns = useMemo<ColumnDef<StockAdjustmentLineData>[]>(
    () => [
      {
        accessorKey: 'locationName',
        header: 'Location',
        cell: ({ row }) => <StringCell value={row.original.locationName} />,
        enableSorting: true,
      },
      {
        accessorKey: 'locationPath',
        header: 'Path',
        cell: ({ row }) => <span className="text-xs text-muted-foreground">{row.original.locationPath ?? '—'}</span>,
        enableSorting: false,
      },
      {
        accessorKey: 'uomQty',
        header: 'Quantity',
        cell: ({ row }) => <LineQuantity inventoryItemId={inventoryItemId} line={row.original} />,
        enableSorting: true,
      },
      ...(isSerial
        ? [
            {
              id: 'serials',
              header: 'Serials',
              cell: ({ row }) => (
                <span
                  className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs ${
                    row.original.isBalanced ? 'bg-success/15 text-success-ink' : 'bg-warning/15 text-warning-ink'
                  }`}
                >
                  {row.original.lineItemsCount}/{row.original.uomQty}
                </span>
              ),
            } satisfies ColumnDef<StockAdjustmentLineData>,
          ]
        : []),
      ...(isDraft || onSelectLine
        ? [
            {
              id: 'actions',
              header: '',
              cell: ({ row }) => (
                <RowActions
                  actions={[
                    {
                      id: 'view',
                      icon: Eye,
                      label: 'View',
                      permission: SITE_STOCK_ADJUSTMENTS.view,
                      hidden: !onSelectLine,
                      onClick: () => onSelectLine?.(row.original.id),
                    },
                    {
                      id: 'edit',
                      icon: Pencil,
                      label: 'Edit',
                      permission: SITE_STOCK_ADJUSTMENTS.edit,
                      hidden: !isDraft,
                      dialog: {
                        title: 'Edit Line',
                        description: 'Update the storage location or quantity for this line.',
                        content: (close) => (
                          <EditOpeningLineForm
                            adjustmentId={adjustmentId}
                            inventoryItemId={inventoryItemId}
                            line={row.original}
                            tracking={tracking}
                            onSuccess={close}
                            onCancel={close}
                          />
                        ),
                      },
                    },
                    {
                      id: 'delete',
                      icon: Trash2,
                      label: 'Remove',
                      permission: SITE_STOCK_ADJUSTMENTS.edit,
                      variant: 'destructive',
                      hidden: !isDraft,
                      confirm: {
                        title: 'Remove this line?',
                        description: 'This line and any serials added under it will be removed.',
                      },
                      onClick: () =>
                        removeLineMutation.mutateAsync(row.original.id, {
                          onSuccess: () => {
                            if (selectedLineId === row.original.id) onSelectLine?.(null);
                          },
                        }),
                    },
                  ]}
                />
              ),
              enableSorting: false,
              enableHiding: false,
            } satisfies ColumnDef<StockAdjustmentLineData>,
          ]
        : []),
    ],
    [
      adjustmentId,
      inventoryItemId,
      isDraft,
      isSerial,
      tracking,
      removeLineMutation.mutateAsync,
      selectedLineId,
      onSelectLine,
    ],
  );

  const stockAdjustmentLinesByLotTable = useDataTable({
    columns,
    query: stockAdjustmentLinesByLotTableQuery,
    slug: `stock-adjustment-${adjustmentId}-lot-${lot.id}-lines`,
    label: 'line',
    enableRowSelection: false,
    onStatePush: () =>
      queryClient.invalidateQueries({ queryKey: STOCK_ADJUSTMENT_LINES_BY_LOT_TABLE_KEY(adjustmentId, lot.id) }),
  });

  const handleDeleteLot = () => {
    void confirm({
      title: `Delete lot ${lot.lotNumber}?`,
      description: 'This lot and all its lines and serials will be deleted.',
      confirmLabel: 'Delete',
      variant: 'destructive',
      onConfirm: () => deleteLotMutation.mutateAsync(lot.id),
    });
  };

  return (
    <div className="space-y-6">
      <DetailHeader
        title={lot.lotNumber}
        actions={
          isDraft ? (
            <>
              <Button
                permission={SITE_STOCK_ADJUSTMENTS.edit}
                size="sm"
                variant="outline"
                startAdornment={<Pencil className="size-3.5" />}
                onClick={editLotDialog.open}
              >
                Edit Lot
              </Button>
              <Button
                permission={SITE_STOCK_ADJUSTMENTS.edit}
                size="sm"
                variant="destructive"
                startAdornment={<Trash2 className="size-3.5" />}
                onClick={handleDeleteLot}
                isLoading={deleteLotMutation.isPending}
              >
                Delete Lot
              </Button>
            </>
          ) : undefined
        }
      />
      <DetailSection wrap>
        <DetailField className="px-4 py-2" label="Mfg" type="date" value={lot.manufacturingDate} />
        <DetailField className="px-4 py-2" label="Exp" type="date" value={lot.expiryDate} />
        <DetailField
          className="px-4 py-2"
          label="Total"
          type="string"
          mono
          value={fmt.quantity(lot.display.totalQuantity).primary}
        />
        {lot.size && batchUnit && (
          <DetailField
            className="px-4 py-2"
            label="Measured"
            type="string"
            value={
              <BatchSizeText size={lot.size} uomSymbol={lot.size.uomSymbol} primarySymbol={batchUnit.primarySymbol} />
            }
          />
        )}
        <DetailField className="px-4 py-2" label="Lines" type="number" value={lot.linesCount} />
      </DetailSection>

      <DataTable
        table={stockAdjustmentLinesByLotTable}
        permission={SITE_STOCK_ADJUSTMENTS.view}
        mode="compact"
        selectedRowId={selectedLineId ?? null}
        searchConfig={{
          columns: [
            { id: 'locationName', label: 'Location' },
            { id: 'locationPath', label: 'Path' },
          ],
          searchAll: true,
        }}
        filters={[
          <ValueFilter key="quantity" name="quantity" label="Quantity" fieldType="number" />,
          <UomFilter key="uomId" inventoryItemId={inventoryItemId} />,
        ]}
        toolbarActions={
          isDraft
            ? {
                actions: (
                  <Button
                    permission={SITE_STOCK_ADJUSTMENTS.edit}
                    shortcut="n"
                    size="sm"
                    startAdornment={<Plus className="size-4" />}
                    onClick={addLineDialog.open}
                  >
                    Add Line
                  </Button>
                ),
              }
            : undefined
        }
        emptyStateConfig={{
          icon: ClipboardList,
          title: 'No lines yet',
          description: 'Distribute opening stock across locations.',
          action: isDraft ? (
            <Button
              permission={SITE_STOCK_ADJUSTMENTS.edit}
              startAdornment={<Plus className="size-4" />}
              onClick={addLineDialog.open}
            >
              Add Line
            </Button>
          ) : undefined,
        }}
      />

      <EditLotDialog adjustmentId={adjustmentId} inventoryItemId={inventoryItemId} lot={lot} handle={editLotDialog} />

      <Dialog
        handle={addLineDialog}
        icon={ClipboardMinus}
        title="Add Line"
        description={
          isSerial
            ? 'Pick a storage location for this line. Quantity is derived from the serials you add.'
            : 'Distribute opening stock across a storage location.'
        }
        content={(close) => (
          <AddOpeningLineForm
            adjustmentId={adjustmentId}
            inventoryItemId={inventoryItemId}
            defaultUomId={batchUnit?.sizeKind === UomSizeKindValues.PIECES_BY_BATCH ? batchUnit.uomId : primaryUomId}
            stockAdjustmentLotId={lot.id}
            tracking={tracking}
            onSuccess={close}
            onCancel={close}
          />
        )}
      />
    </div>
  );
};
