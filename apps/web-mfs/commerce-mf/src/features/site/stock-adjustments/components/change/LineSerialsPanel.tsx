import { useQueryClient } from '@tanstack/react-query';
import { SITE_STOCK_ADJUSTMENTS } from '@vritti/commerce-permissions/stock-adjustments';
import { Alert } from '@vritti/quantum-ui/Alert';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import {
  type ColumnDef,
  CompactTableSkeleton,
  DataTable,
  DateTimeCell,
  getSelectionColumn,
  RowActions,
  type SelectActions,
  StringCell,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { DetailField, DetailHeader, DetailSection } from '@vritti/quantum-ui/DetailField';
import { Empty } from '@vritti/quantum-ui/Empty';
import { useBarcodeScanner, useConfirm, useDialog } from '@vritti/quantum-ui/hooks';
import { formatHotkey, KbdGroup } from '@vritti/quantum-ui/Kbd';
import { PageContentDetails } from '@vritti/quantum-ui/PageContent';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import { ScanBarcodeButton } from '@vritti/quantum-ui/ScanBarcodeButton';
import { Skeleton } from '@vritti/quantum-ui/Skeleton';
import { ValueFilter } from '@vritti/quantum-ui/ValueFilter';
import { Pencil, Plus, ScanBarcode, Tags, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo } from 'react';
import {
  STOCK_ADJUSTMENT_LINE_ITEMS_TABLE_KEY,
  useAddStockAdjustmentLineItem,
  useRemoveStockAdjustmentLine,
  useRemoveStockAdjustmentLineItem,
  useStockAdjustmentLine,
  useStockAdjustmentLineItemsTable,
} from '@/hooks/site/stock-adjustments';
import type {
  StockAdjustmentData,
  StockAdjustmentLineData,
  StockAdjustmentLineItemData,
} from '@/schemas/stock-adjustments';
import { EditChangeLineDialog } from '../../forms/change/EditChangeLineDialog';
import { PickSerialDialog } from '../../forms/change/PickSerialDialog';

interface LineSerialsPanelProps {
  adjustment: StockAdjustmentData;
  lineId: string | null;
  isDraft: boolean;
  onLineRemoved: () => void;
}

export const LineSerialsPanel = ({ adjustment, lineId, isDraft, onLineRemoved }: LineSerialsPanelProps) => {
  const { data: line, isLoading, isError, refetch } = useStockAdjustmentLine(adjustment.id, lineId);

  return (
    <PageContentDetails
      isLoading={isLoading}
      loadingContent={<LineSerialsPanelSkeleton />}
      isError={isError}
      errorTitle="Couldn't load this line"
      onRetry={refetch}
      isEmpty={!line}
      emptyState={<Empty icon={<Tags />} title="No line selected" description="Select a line from the left panel." />}
    >
      {line && lineId ? (
        <LineSerialsPanelContent
          adjustment={adjustment}
          lineId={lineId}
          line={line}
          isDraft={isDraft}
          onLineRemoved={onLineRemoved}
        />
      ) : null}
    </PageContentDetails>
  );
};

interface LineSerialsPanelContentProps {
  adjustment: StockAdjustmentData;
  lineId: string;
  line: StockAdjustmentLineData;
  isDraft: boolean;
  onLineRemoved: () => void;
}

function LineSerialsPanelContent({ adjustment, lineId, line, isDraft, onLineRemoved }: LineSerialsPanelContentProps) {
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const pickDialog = useDialog();
  const editLineDialog = useDialog();

  const stockAdjustmentLineItemsTableQuery = useStockAdjustmentLineItemsTable(adjustment.id, lineId);
  const removeLineMutation = useRemoveStockAdjustmentLine(adjustment.id);
  const removeItemMutation = useRemoveStockAdjustmentLineItem(adjustment.id, lineId);
  const addSerialMutation = useAddStockAdjustmentLineItem(adjustment.id, lineId);

  const scanner = useBarcodeScanner({
    mutation: addSerialMutation,
    toVariables: (code) => ({ serialNumber: code }),
    enabled: isDraft,
  });

  useEffect(() => {
    if (line.isBalanced && pickDialog.isOpen) pickDialog.close();
  }, [line.isBalanced, pickDialog]);

  const handleRemoveLine = () => {
    void confirm({
      title: 'Remove this line?',
      description: 'This line and any picked serials will be removed.',
      confirmLabel: 'Remove',
      variant: 'destructive',
      onConfirm: () => removeLineMutation.mutateAsync(lineId, { onSuccess: () => onLineRemoved() }),
    });
  };

  const columns = useMemo<ColumnDef<StockAdjustmentLineItemData>[]>(
    () => [
      ...(isDraft ? [getSelectionColumn<StockAdjustmentLineItemData>()] : []),
      {
        accessorKey: 'serialNumber',
        header: 'Serial Number',
        cell: ({ row }) => <StringCell value={row.original.serialNumber} mono />,
        enableSorting: true,
      },
      {
        accessorKey: 'createdAt',
        header: 'Picked At',
        cell: ({ row }) => <DateTimeCell value={row.original.createdAt} />,
        enableSorting: true,
      },
      ...(isDraft
        ? [
            {
              id: 'actions',
              header: '',
              cell: ({ row }) => (
                <RowActions
                  actions={[
                    {
                      id: 'unpick',
                      icon: Trash2,
                      label: 'Unpick',
                      permission: SITE_STOCK_ADJUSTMENTS.edit,
                      variant: 'destructive',
                      confirm: {
                        title: 'Remove this serial?',
                        description: 'This serial will no longer be consumed by this line.',
                        confirmLabel: 'Remove',
                        variant: 'destructive',
                      },
                      onClick: () => removeItemMutation.mutateAsync(row.original.id),
                    },
                  ]}
                />
              ),
              enableSorting: false,
              enableHiding: false,
            } satisfies ColumnDef<StockAdjustmentLineItemData>,
          ]
        : []),
    ],
    [isDraft, removeItemMutation.mutateAsync],
  );

  const stockAdjustmentLineItemsTable = useDataTable({
    columns,
    query: stockAdjustmentLineItemsTableQuery,
    slug: `stock-adjustment-${adjustment.id}-line-${lineId}-items`,
    label: 'serial',
    enableRowSelection: isDraft,
    onStatePush: () =>
      queryClient.invalidateQueries({ queryKey: STOCK_ADJUSTMENT_LINE_ITEMS_TABLE_KEY(adjustment.id, lineId) }),
  });
  const { table } = stockAdjustmentLineItemsTable;

  const handleBulkUnpick = useCallback(
    (rows: Parameters<SelectActions<StockAdjustmentLineItemData>>[0]) => {
      void confirm({
        title: `Remove ${pluralize('serial', rows.length, true)}?`,
        description: 'These serials will no longer be consumed by this line.',
        confirmLabel: 'Remove',
        variant: 'destructive',
        onConfirm: async () => {
          await Promise.all(rows.map((r) => removeItemMutation.mutateAsync(r.original.id)));
          table.resetRowSelection();
        },
      });
    },
    [confirm, removeItemMutation, table],
  );

  return (
    <div className="space-y-6">
      <DetailHeader
        title={line.quantLotNumber}
        badges={
          <Badge variant={line.isBalanced ? 'success' : 'warning'}>
            {line.lineItemsCount}/{line.uomQty} · {line.isBalanced ? 'Balanced' : 'Not Balanced'}
          </Badge>
        }
        description={line.quantLocationPath || undefined}
        actions={
          isDraft ? (
            <>
              <ScanBarcodeButton scanner={scanner} />
              <Button
                permission={SITE_STOCK_ADJUSTMENTS.edit}
                size="sm"
                variant="outline"
                startAdornment={<Pencil className="size-3.5" />}
                onClick={editLineDialog.open}
              >
                Edit Line
              </Button>
              <Button
                permission={SITE_STOCK_ADJUSTMENTS.edit}
                size="sm"
                variant="destructive"
                startAdornment={<Trash2 className="size-3.5" />}
                onClick={handleRemoveLine}
                isLoading={removeLineMutation.isPending}
              >
                Remove Line
              </Button>
            </>
          ) : undefined
        }
      />

      <DetailSection wrap>
        <DetailField
          className="px-4 py-2"
          label="Available"
          type="string"
          mono
          value={
            line.quantAvailableQuantity != null
              ? `${line.quantAvailableQuantity} ${adjustment.inventoryItemUomSymbol}`
              : null
          }
        />
        <DetailField
          className="px-4 py-2"
          label="Quantity"
          type="string"
          mono
          value={`${line.uomQty} ${adjustment.inventoryItemUomSymbol}`}
        />
      </DetailSection>

      {scanner.isActive && (
        <Alert
          variant="info"
          icon={<ScanBarcode className="size-4" />}
          title="Scan Mode Active"
          description={`Point your scanner at a barcode — each scan auto-picks a serial for this line. Press ${formatHotkey(scanner.toggleShortcut).display} to toggle or ${formatHotkey(scanner.exitShortcut).display} to exit.`}
          action={
            <Button
              size="sm"
              variant="outline"
              onClick={scanner.disable}
              endAdornment={<KbdGroup shortcut={scanner.exitShortcut} />}
            >
              Exit
            </Button>
          }
        />
      )}

      <DataTable
        table={stockAdjustmentLineItemsTable}
        permission={SITE_STOCK_ADJUSTMENTS.view}
        mode="compact"
        searchConfig={{ columns: [{ id: 'serialNumber', label: 'Serial' }], searchAll: true }}
        filters={[<ValueFilter key="serialNumber" name="serialNumber" label="Serial" fieldType="string" />]}
        selectActions={(rows) => (
          <Button
            permission={SITE_STOCK_ADJUSTMENTS.edit}
            size="sm"
            variant="destructive"
            startAdornment={<Trash2 className="size-3.5" />}
            onClick={() => handleBulkUnpick(rows)}
            isLoading={removeItemMutation.isPending}
          >
            Remove
          </Button>
        )}
        toolbarActions={
          isDraft
            ? {
                actions: (
                  <Button
                    permission={SITE_STOCK_ADJUSTMENTS.edit}
                    shortcut="n"
                    size="sm"
                    startAdornment={<Plus className="size-4" />}
                    onClick={pickDialog.open}
                    disabled={line.isBalanced || !line.quantId}
                  >
                    Pick Serial
                  </Button>
                ),
              }
            : undefined
        }
        emptyStateConfig={{
          icon: Tags,
          title: 'No serials picked',
          description: 'Pick a serial to consume.',
          action:
            isDraft && !line.isBalanced && line.quantId ? (
              <Button
                permission={SITE_STOCK_ADJUSTMENTS.edit}
                startAdornment={<Plus className="size-4" />}
                onClick={pickDialog.open}
              >
                Pick Serial
              </Button>
            ) : undefined,
        }}
      />

      <PickSerialDialog
        adjustmentId={adjustment.id}
        lineId={lineId}
        quantId={line.quantId}
        lineItemsCount={line.lineItemsCount}
        quantity={line.uomQty}
        handle={pickDialog}
      />
      <EditChangeLineDialog
        adjustmentId={adjustment.id}
        inventoryItemId={adjustment.inventoryItemId}
        line={line}
        tracking="SERIAL"
        adjustmentType={adjustment.type}
        handle={editLineDialog}
      />
    </div>
  );
}

function LineSerialsPanelSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-1.5">
          <Skeleton className="h-6 w-32" />
          <Skeleton className="h-4 w-48" />
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-8 w-28 rounded-md" />
          <Skeleton className="h-8 w-24 rounded-md" />
          <Skeleton className="h-8 w-28 rounded-md" />
        </div>
      </div>
      <DetailSection wrap>
        {Array.from({ length: 2 }).map((_, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: static skeleton list
          <div key={i} className="space-y-1.5 px-4 py-2">
            <Skeleton className="h-3 w-14" />
            <Skeleton className="h-4 w-20" />
          </div>
        ))}
      </DetailSection>
      <CompactTableSkeleton
        rows={4}
        columns={[
          { headerWidth: 'w-24', cellWidth: 'w-36' },
          { headerWidth: 'w-16', cellWidth: 'w-28' },
        ]}
      />
    </div>
  );
}
