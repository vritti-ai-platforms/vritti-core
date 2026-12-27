import { useQueryClient } from '@tanstack/react-query';
import { SITE_INVENTORY_ITEMS } from '@vritti/commerce-permissions/inventory-items';
import { useFeaturePaths } from '@vritti/platform-ui';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import { type ColumnDef, DataTable, getSelectionColumn, StringCell, useDataTable } from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDataDialog } from '@vritti/quantum-ui/hooks';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import { SelectFilter } from '@vritti/quantum-ui/Select';
import { Typography } from '@vritti/quantum-ui/Typography';
import type { AxiosError } from 'axios';
import { ListPlus, PackageCheck } from 'lucide-react';
import type React from 'react';
import { useNavigate } from 'react-router-dom';
import { INVENTORY_ITEM_CANDIDATES_TABLE_KEY, useInventoryItemCandidatesTable } from '@/hooks/site/inventory-items';
import {
  CandidateReplenishmentsProvider,
  checkCandidate,
  isCandidateBlocked,
  replenishmentOf,
  useCandidateReplenishments,
  useCandidateReplenishmentsStore,
  useCandidateValuationDefault,
} from '@/providers/site-items/CandidateReplenishmentsProvider';
import { inventoryItemTypeConfig, inventoryItemTypeOptions } from '@/schemas/inventory-items';
import type { BulkAddToSiteItem, SiteItemCandidateRow } from '@/schemas/site-items';
import { CategoryFilter } from '@/selectors/category';
import { inventoryItemsPath } from '@/utils/featurePaths';
import { CandidatePriceCell } from './add-items/CandidatePriceCell';
import { CandidateReplenishmentCell, CandidateReplenishmentHeader } from './add-items/CandidateReplenishmentCell';
import { BulkAddToSiteForm, NO_PRICED_ITEMS } from './forms/BulkAddToSiteForm';

type FieldError = { field: string; message: string };

const ITEM_FIELD_PREFIX = 'items.';

// The item's name and SKU, with the server's reason underneath once a bulk add refused it
const CandidateItemCell: React.FC<{ row: SiteItemCandidateRow }> = ({ row }) => {
  const refused = useCandidateReplenishments((state) => state.refused.get(row.id));
  return (
    <div className="flex flex-col gap-1">
      <span>{row.name}</span>
      <StringCell value={row.sku} mono className="text-xs text-muted-foreground" />
      {refused && (
        <Typography variant="caption" intent="error">
          {refused}
        </Typography>
      )}
    </div>
  );
};

// One definition for every render: the input cells read their row from the page's store, so nothing here changes
const COLUMNS: ColumnDef<SiteItemCandidateRow>[] = [
  getSelectionColumn<SiteItemCandidateRow>(),
  {
    accessorKey: 'name',
    header: 'Item',
    enableSorting: true,
    size: 240,
    meta: { grow: true, label: 'Item' },
    cell: ({ row }) => <CandidateItemCell row={row.original} />,
  },
  {
    accessorKey: 'categoryName',
    header: 'Category',
    enableSorting: false,
    size: 140,
    cell: ({ row }) => <StringCell value={row.original.categoryName} />,
  },
  {
    accessorKey: 'type',
    header: 'Type',
    enableSorting: false,
    size: 130,
    cell: ({ row }) => {
      const config = inventoryItemTypeConfig[row.original.type];
      return <Badge variant={config.variant}>{config.label}</Badge>;
    },
  },
  {
    id: 'replenishment',
    header: () => <CandidateReplenishmentHeader />,
    size: 700,
    meta: { label: 'Replenishment' },
    enableSorting: false,
    cell: ({ row }) => <CandidateReplenishmentCell row={row} />,
  },
  {
    id: 'valuationPrice',
    header: 'Starting Price',
    size: 200,
    meta: { label: 'Starting Price' },
    enableSorting: false,
    cell: ({ row }) => <CandidatePriceCell row={row} />,
  },
];

// The server's reason for each row it refused, keyed by item, from a refused bulk add's field errors
function refusedRows(error: AxiosError): Map<string, string> {
  const data = error.response?.data as { errors?: FieldError[] } | undefined;
  if (!data?.errors) return new Map();
  return new Map(
    data.errors.flatMap(({ field, message }) =>
      field.startsWith(ITEM_FIELD_PREFIX) ? [[field.slice(ITEM_FIELD_PREFIX.length), message] as const] : [],
    ),
  );
}

interface AddSelectedItemsButtonProps {
  selected: SiteItemCandidateRow[];
  onAdd: () => void;
}

// Adds the selected items; besides the edited row, the only part of the page that re-renders on every typed level or
// price, to say whether each selected item can be added as entered. It waits for the price control the site's legal
// entity gives new items, which decides whether a row needs its price
const AddSelectedItemsButton: React.FC<AddSelectedItemsButtonProps> = ({ selected, onAdd }) => {
  const entered = useCandidateReplenishments((state) => state.entered);
  const refused = useCandidateReplenishments((state) => state.refused);
  const { defaultPriceControl, loading } = useCandidateValuationDefault();
  const invalid = selected.filter((row) => isCandidateBlocked({ entered, refused }, row, defaultPriceControl)).length;
  const addTip =
    selected.length === 0
      ? 'Select the items to add'
      : invalid > 0
        ? `Can't add ${pluralize('selected item', invalid, true)} as entered — fix what the row shows or untick it`
        : '';
  return (
    <Button
      size="sm"
      permission={SITE_INVENTORY_ITEMS.setup.add}
      startAdornment={<ListPlus className="size-4" />}
      disabled={addTip !== ''}
      disabledTip={addTip}
      isLoading={loading}
      onClick={onAdd}
    >
      {addTip === '' ? `Add ${pluralize('Item', selected.length, true)}` : 'Add Items'}
    </Button>
  );
};

// The page under its replenishments provider: the candidates table, its filters, the Add button and its dialog
const AddInventoryItemsContent = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const itemsPath = inventoryItemsPath(useFeaturePaths());
  const query = useInventoryItemCandidatesTable();
  const replenishments = useCandidateReplenishmentsStore();
  const addDialog = useDataDialog<BulkAddToSiteItem[]>();
  const { defaultPriceControl } = useCandidateValuationDefault();

  const candidatesTable = useDataTable({
    columns: COLUMNS,
    slug: 'commerce-site-inventory-items-add',
    label: 'item',
    query,
    enableRowSelection: true,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: INVENTORY_ITEM_CANDIDATES_TABLE_KEY }),
  });
  const { selection } = candidatesTable;

  // Opens the dialog choosing the purchasing group, with every selected item (from whichever page it was picked on), its
  // replenishment and its starting price — the button is enabled only when each can be added as entered
  function handleAdd() {
    const state = replenishments.getState();
    addDialog.open(
      selection.rows.flatMap((row) => {
        const check = checkCandidate(row, replenishmentOf(state, row), defaultPriceControl);
        return check.valid ? [check.item] : [];
      }),
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Add Items"
        description="The organization's items this site does not carry yet — pick them, how the site restocks each and what each is worth to begin with, then add them in one go"
        actions={
          <Button variant="outline" size="sm" onClick={() => itemsPath && navigate(itemsPath)}>
            Cancel
          </Button>
        }
      />
      <DataTable
        table={candidatesTable}
        permission={SITE_INVENTORY_ITEMS.setup.add}
        contextBar={
          <>
            <CategoryFilter key="categoryIds" name="categoryIds" placeholder="All" multiple mode="context" />
            <SelectFilter
              key="type"
              name="type"
              label="Type"
              placeholder="All"
              multiple
              options={inventoryItemTypeOptions}
              mode="context"
            />
          </>
        }
        searchConfig={{
          columns: [
            { id: 'name', label: 'Name' },
            { id: 'sku', label: 'SKU' },
          ],
          searchAll: true,
        }}
        toolbarActions={{
          actions: <AddSelectedItemsButton selected={selection.rows} onAdd={handleAdd} />,
        }}
        emptyStateConfig={{
          icon: PackageCheck,
          title: 'Nothing to add',
          description: 'This site already carries every item of the organization.',
        }}
      />
      <Dialog
        handle={addDialog}
        icon={ListPlus}
        title="Add Items"
        description={(items) =>
          `Add ${pluralize('item', items.length, true)} to this site, restocked and priced as set on each row.`
        }
        render={(close, items) => (
          <BulkAddToSiteForm
            items={items}
            pricedItems={NO_PRICED_ITEMS}
            onSuccess={() => {
              close();
              selection.clear();
              replenishments.getState().reset();
            }}
            onRefused={(error) => replenishments.getState().refuse(refusedRows(error))}
            onCancel={close}
          />
        )}
      />
    </div>
  );
};

// `…/inventory-items/add` — the organization's items the current site does not carry, picked by category and type, each
// starting on manual restocking with no levels, added with one purchasing group in one go
export const AddInventoryItemsPage = () => (
  <CandidateReplenishmentsProvider>
    <AddInventoryItemsContent />
  </CandidateReplenishmentsProvider>
);
