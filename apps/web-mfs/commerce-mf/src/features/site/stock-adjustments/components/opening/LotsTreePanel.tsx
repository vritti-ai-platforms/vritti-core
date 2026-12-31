import { SITE_STOCK_ADJUSTMENTS } from '@vritti/commerce-permissions/stock-adjustments';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import { Empty } from '@vritti/quantum-ui/Empty';
import { type Formatters, useDialog, useFormatters } from '@vritti/quantum-ui/hooks';
import { PageContentPanel } from '@vritti/quantum-ui/PageContent';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import type { TreeDataItem, TreeRenderItemParams } from '@vritti/quantum-ui/TreeView';
import { TreeView } from '@vritti/quantum-ui/TreeView';
import { Typography } from '@vritti/quantum-ui/Typography';
import { Boxes, MapPin, Plus } from 'lucide-react';
import { useStockAdjustmentTree } from '@/hooks/site/stock-adjustments';
import type { StockAdjustmentTreeNode } from '@/schemas/stock-adjustments';
import { AddLotDialog } from '../../forms/opening/AddLotDialog';

interface LotsTreePanelProps {
  adjustmentId: string;
  inventoryItemId: string;
  isDraft: boolean;
  selectedId: string | null;
  onSelect: (selection: { kind: 'lot' | 'line'; lotId: string; lineId: string | null } | null) => void;
}

interface LotsTreeNodeData extends TreeDataItem {
  kind: 'lot' | 'line';
  // The lot itself, or the one a line is in
  lotId: string;
  isBalanced: boolean;
  display?: StockAdjustmentTreeNode['display'];
  linesCount?: number;
  uomQty?: number;
  lineItemsCount?: number;
}

const toTreeData = (nodes: StockAdjustmentTreeNode[], lotId?: string): LotsTreeNodeData[] =>
  nodes.map((n) => ({
    id: n.id,
    name: n.name,
    kind: n.kind,
    lotId: lotId ?? n.id,
    isBalanced: n.isBalanced,
    display: n.display,
    linesCount: n.linesCount,
    uomQty: n.uomQty,
    lineItemsCount: n.lineItemsCount,
    children: n.children?.length ? toTreeData(n.children, lotId ?? n.id) : undefined,
  }));

const TreeRow = (fmt: Formatters) =>
  function LotsRow({ item }: TreeRenderItemParams) {
    const node = item as LotsTreeNodeData;
    const Icon = node.kind === 'lot' ? Boxes : MapPin;
    const badgeText =
      node.kind === 'lot'
        ? fmt.quantity(node.display?.totalQuantity).primary
        : `${node.lineItemsCount ?? 0}/${node.uomQty ?? 0}`;
    const balanced = node.isBalanced;
    return (
      <div className="flex items-center gap-1.5 flex-1 min-w-0">
        <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
        <Typography variant="body2" className="truncate">
          {node.name}
        </Typography>
        <Badge
          variant="secondary"
          className={`ml-auto text-xs rounded-full px-1.5 py-0.5 leading-none ${
            balanced ? 'bg-success/15 text-success-ink' : 'bg-warning/15 text-warning-ink'
          }`}
        >
          {badgeText}
        </Badge>
      </div>
    );
  };

export const LotsTreePanel = ({ adjustmentId, inventoryItemId, isDraft, selectedId, onSelect }: LotsTreePanelProps) => {
  const { data: tree = [], isLoading, isError, refetch } = useStockAdjustmentTree(adjustmentId);
  const addLotDialog = useDialog();

  const treeData = toTreeData(tree);
  const fmt = useFormatters();
  const renderItem = TreeRow(fmt);

  return (
    <>
      <PageContentPanel
        className="w-80"
        header={
          <div className="space-y-1">
            <div className="text-sm font-semibold">Lots</div>
            <div className="text-xs text-muted-foreground">{pluralize('lot', tree.length, true)}</div>
          </div>
        }
        actions={
          isDraft ? (
            <Button
              permission={SITE_STOCK_ADJUSTMENTS.edit}
              size="sm"
              startAdornment={<Plus className="size-3.5" />}
              onClick={addLotDialog.open}
            >
              Add Lot
            </Button>
          ) : null
        }
        isLoading={isLoading}
        isError={isError}
        errorTitle="Couldn't load lots"
        onRetry={refetch}
        isEmpty={tree.length === 0}
        emptyState={
          <Empty
            icon={<Boxes />}
            title="No lots"
            description={isDraft ? 'Add the first lot to begin distributing.' : 'No lots in this adjustment.'}
          />
        }
      >
        <TreeView
          data={treeData}
          selectedItemId={selectedId}
          onSelectChange={(item) => {
            if (!item) return onSelect(null);
            const node = item as LotsTreeNodeData;
            onSelect({ kind: node.kind, lotId: node.lotId, lineId: node.kind === 'line' ? node.id : null });
          }}
          renderItem={renderItem}
          defaultNodeIcon={Boxes}
          defaultLeafIcon={MapPin}
        />
      </PageContentPanel>

      <AddLotDialog
        adjustmentId={adjustmentId}
        inventoryItemId={inventoryItemId}
        handle={addLotDialog}
        onAdded={(lotId) => onSelect({ kind: 'lot', lotId, lineId: null })}
      />
    </>
  );
};
