import { useQueryClient } from '@tanstack/react-query';
import { SITE_OUTBOUND_DELIVERIES } from '@vritti/commerce-permissions/outbound-deliveries';
import { Button } from '@vritti/quantum-ui/Button';
import { type ColumnDef, DataTable, getSelectionColumn, StringCell, useDataTable } from '@vritti/quantum-ui/DataTable';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import { TextField } from '@vritti/quantum-ui/TextField';
import { Typography } from '@vritti/quantum-ui/Typography';
import type { AxiosError } from 'axios';
import { ListPlus, PackageSearch } from 'lucide-react';
import type React from 'react';
import { useEffect } from 'react';
import {
  OUTBOUND_DELIVERY_PACKAGE_MATERIAL_CANDIDATES_TABLE_KEY,
  useAddOutboundDeliveryPackageMaterials,
  usePackageMaterialCandidatesTable,
} from '@/hooks/site/outbound-deliveries';
import {
  type MaterialQuantityIssue,
  materialQuantityIssue,
  PackageMaterialQuantitiesProvider,
  usePackageMaterialQuantities,
  usePackageMaterialQuantitiesStore,
} from '@/providers/outbound-deliveries/PackageMaterialQuantitiesProvider';
import type {
  AddOutboundDeliveryPackageMaterialPayload,
  OutboundDeliveryPackage,
  PackageMaterialCandidateRow,
} from '@/schemas/outbound-deliveries';
import { amountText } from '../../components/outbound-delivery-packing';

interface AddPackageMaterialDialogProps {
  deliveryId: string;
  pkg: OutboundDeliveryPackage;
  onSuccess: () => void;
  onCancel: () => void;
}

interface MaterialCandidateRowRef {
  original: PackageMaterialCandidateRow;
  getIsSelected: () => boolean;
  getCanSelect: () => boolean;
  toggleSelected: (value?: boolean) => void;
}

type FieldError = { field: string; message: string };

const TABLE_SLUG = 'commerce-site-outbound-delivery-package-material-candidates';
const ITEM_FIELD = /^items\.(\d+)\./;
// The most materials one bulk add takes
const MAX_ITEMS = 50;

// The row's key: the candidate rows carry no id of their own, and ticks are kept by it from page to page
function rowIdOf(row: PackageMaterialCandidateRow): string {
  return row.inventoryItemId;
}

// Only a material with free stock at the site can be ticked; one already ticked can always be unticked, even when a
// fresh count shows its stock gone
function canTick(row: { original: PackageMaterialCandidateRow; getIsSelected: () => boolean }): boolean {
  return row.original.freeStock > 0 || row.getIsSelected();
}

// The material's name with its SKU under it
const MaterialItemCell: React.FC<{ row: PackageMaterialCandidateRow }> = ({ row }) => (
  <div className="flex flex-col items-center gap-1">
    <span>{row.name}</span>
    <StringCell value={row.sku} mono className="text-xs text-muted-foreground" />
  </div>
);

// How much of the material is free at the site, in its stock unit; a warning where none is
const FreeStockCell: React.FC<{ row: PackageMaterialCandidateRow }> = ({ row }) => {
  const fmt = useFormatters();
  if (row.freeStock <= 0) {
    return (
      <Typography variant="caption" intent="warning">
        None free
      </Typography>
    );
  }
  return <StringCell value={amountText(fmt, row.freeStock, row.uomSymbol)} mono />;
};

// The quantity to add of one material. It reads its own quantity from the dialog's store, so typing in one row never
// re-renders the others; the first keystroke ticks the row, and a row that can't be ticked can't be typed in
const MaterialQuantityCell: React.FC<{ row: MaterialCandidateRowRef }> = ({ row }) => {
  const fmt = useFormatters();
  const item = row.original;
  const enter = usePackageMaterialQuantities((state) => state.enter);
  const quantity = usePackageMaterialQuantities((state) => state.entered.get(item.inventoryItemId));
  const refusal = usePackageMaterialQuantities((state) => state.refused.get(item.inventoryItemId));
  const selected = row.getIsSelected();
  const issue = selected ? materialQuantityIssue(item, quantity) : null;
  const issueText: Record<MaterialQuantityIssue, string> = {
    needed: 'Quantity needed',
    notPositive: 'Enter a quantity above 0',
    wholeOnly: 'Whole units only',
    tooPrecise: 'Up to 3 decimal places',
    aboveFree: `Only ${amountText(fmt, item.freeStock, item.uomSymbol)} free`,
  };

  return (
    <div className="mx-auto w-64">
      <TextField
        type="number"
        aria-label={`${item.name} quantity`}
        placeholder="Qty"
        positive
        integer={!item.allowDecimal}
        step={item.allowDecimal ? '0.001' : '1'}
        endAdornment={item.uomSymbol}
        className="font-mono"
        value={quantity ?? ''}
        disabled={!selected && !row.getCanSelect()}
        error={refusal ?? (issue ? issueText[issue] : undefined)}
        onChange={(value: unknown) => {
          enter(item.inventoryItemId, typeof value === 'number' ? value : Number.NaN);
          if (!selected) row.toggleSelected(true);
        }}
      />
    </div>
  );
};

// One definition for every render: the cells read their quantities from the dialog's store, so nothing here changes
const COLUMNS: ColumnDef<PackageMaterialCandidateRow>[] = [
  getSelectionColumn<PackageMaterialCandidateRow>(),
  {
    accessorKey: 'name',
    header: 'Item',
    enableSorting: true,
    size: 150,
    meta: { grow: true, label: 'Item' },
    cell: ({ row }) => <MaterialItemCell row={row.original} />,
  },
  {
    accessorKey: 'freeStock',
    header: 'Free at Site',
    enableSorting: true,
    size: 150,
    cell: ({ row }) => <FreeStockCell row={row.original} />,
  },
  {
    id: 'quantity',
    header: 'Quantity',
    size: 300,
    meta: { label: 'Quantity' },
    enableSorting: false,
    enableHiding: false,
    cell: ({ row }) => <MaterialQuantityCell row={row} />,
  },
];

// The server's reason for each material it refused, keyed by item: a refused bulk add names the rows by their place in
// the items sent
function refusedRows(error: AxiosError, items: AddOutboundDeliveryPackageMaterialPayload[]): Map<string, string> {
  const errors = (error.response?.data as { errors?: FieldError[] } | undefined)?.errors ?? [];
  const refused = new Map<string, string>();
  for (const { field, message } of errors) {
    const index = ITEM_FIELD.exec(field)?.[1];
    const item = index === undefined ? undefined : items[Number(index)];
    if (item && !refused.has(item.inventoryItemId)) refused.set(item.inventoryItemId, message);
  }
  return refused;
}

interface AddMaterialsButtonProps {
  selected: PackageMaterialCandidateRow[];
  isPending: boolean;
  onAdd: () => void;
}

// Adds the ticked materials; besides the edited cell, the only part of the dialog that re-renders on every typed
// quantity, to say whether each ticked material has one it can be added with
const AddMaterialsButton: React.FC<AddMaterialsButtonProps> = ({ selected, isPending, onAdd }) => {
  const entered = usePackageMaterialQuantities((state) => state.entered);
  const needQuantity = selected.filter((row) => materialQuantityIssue(row, entered.get(row.inventoryItemId))).length;
  const addTip =
    selected.length === 0
      ? 'Tick the materials to add, or type a quantity'
      : needQuantity > 0
        ? `${pluralize('selected item', needQuantity, true)} need a valid quantity — fix it or untick the row`
        : '';
  return (
    <Button
      type="button"
      permission={SITE_OUTBOUND_DELIVERIES.packages.add}
      startAdornment={<ListPlus className="size-4" />}
      isLoading={isPending}
      loadingText="Adding..."
      disabled={addTip !== ''}
      disabledTip={addTip}
      onClick={onAdd}
    >
      {addTip === '' ? `Add ${pluralize('Item', selected.length, true)}` : 'Add Items'}
    </Button>
  );
};

// The dialog under its quantities provider: the candidates table and the footer
const AddPackageMaterialContent: React.FC<AddPackageMaterialDialogProps> = ({
  deliveryId,
  pkg,
  onSuccess,
  onCancel,
}) => {
  const queryClient = useQueryClient();
  const candidatesTableQuery = usePackageMaterialCandidatesTable(deliveryId, pkg.id);
  const addMutation = useAddOutboundDeliveryPackageMaterials();
  const quantities = usePackageMaterialQuantitiesStore();

  const candidatesTable = useDataTable({
    columns: COLUMNS,
    slug: TABLE_SLUG,
    label: 'packaging item',
    query: candidatesTableQuery,
    getRowId: rowIdOf,
    enableRowSelection: canTick,
    selectionLimit: MAX_ITEMS,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () =>
      queryClient.invalidateQueries({
        queryKey: OUTBOUND_DELIVERY_PACKAGE_MATERIAL_CANDIDATES_TABLE_KEY(deliveryId, pkg.id),
      }),
  });
  const { selection } = candidatesTable;

  // Forgets the quantity, and any refusal, of every row that is no longer ticked
  useEffect(() => {
    quantities.getState().keep(selection.ids);
  }, [quantities, selection.ids]);

  // Sends every ticked material (from whichever page it was ticked on) with its quantity — the button is enabled only
  // when each has one it can be added with. A refusal lands on its rows, over stock figures fetched again
  function handleAdd() {
    const { entered } = quantities.getState();
    const items = selection.rows.flatMap((row) => {
      const quantity = entered.get(row.inventoryItemId);
      return quantity === undefined ? [] : [{ inventoryItemId: row.inventoryItemId, quantity }];
    });
    addMutation.mutate(
      { id: deliveryId, packageId: pkg.id, items },
      {
        onSuccess,
        onError: (error: AxiosError) => {
          quantities.getState().refuse(refusedRows(error, items));
          candidatesTableQuery.refetch();
        },
      },
    );
  }

  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
        <DataTable
          table={candidatesTable}
          mode="compact"
          permission={SITE_OUTBOUND_DELIVERIES.packages.view}
          searchConfig={{
            columns: [
              { id: 'name', label: 'Name' },
              { id: 'sku', label: 'SKU' },
            ],
            searchAll: true,
          }}
          emptyStateConfig={{
            icon: PackageSearch,
            title: 'No packaging items',
            description: "Inventory items of type Packaging are listed here. Serial-tracked items can't be used.",
          }}
        />
      </div>
      <DialogActions>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <AddMaterialsButton selected={selection.rows} isPending={addMutation.isPending} onAdd={handleAdd} />
      </DialogActions>
    </>
  );
};

// Puts packaging material into a package, several items at once, taking it out of stock now; an item the package already
// uses gets more
export const AddPackageMaterialDialog: React.FC<AddPackageMaterialDialogProps> = (props) => (
  <PackageMaterialQuantitiesProvider>
    <AddPackageMaterialContent {...props} />
  </PackageMaterialQuantitiesProvider>
);
