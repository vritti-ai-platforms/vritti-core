import { useQueryClient } from '@tanstack/react-query';
import { ORG_PACKAGING_TYPES } from '@vritti/commerce-permissions/packaging-types';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import { type ColumnDef, StringCell, useDataTable } from '@vritti/quantum-ui/DataTable';
import { Empty } from '@vritti/quantum-ui/Empty';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { PageContentPanel, SidePanelListItem } from '@vritti/quantum-ui/PageContent';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import { SearchBar } from '@vritti/quantum-ui/SearchBar';
import { Typography } from '@vritti/quantum-ui/Typography';
import { ChevronLeft, ChevronRight, Package, Plus, TriangleAlert } from 'lucide-react';
import type React from 'react';
import { useCallback, useRef } from 'react';
import { PACKAGING_TYPES_TABLE_KEY, usePackagingTypesTable } from '@/hooks/organization/packaging-types';
import type { PackagingTypeData } from '@/schemas/packaging-types';
import { PackagingSizeText } from './PackagingSizeText';

const COLUMNS: ColumnDef<PackagingTypeData>[] = [
  { accessorKey: 'name', header: 'Name' },
  { accessorKey: 'code', header: 'Code' },
  { accessorKey: 'isActive', header: 'Status' },
];

interface PackagingTypesListPanelProps {
  selectedId: string | null;
  onSelect: (id: string) => void;
  onAdd: () => void;
}

export const PackagingTypesListPanel: React.FC<PackagingTypesListPanelProps> = ({ selectedId, onSelect, onAdd }) => {
  const fmt = useFormatters();
  const queryClient = useQueryClient();
  const packagingTypesTableQuery = usePackagingTypesTable();
  const packagingTypesTable = useDataTable({
    columns: COLUMNS,
    query: packagingTypesTableQuery,
    slug: 'commerce-org-packaging-types',
    label: 'packaging type',
    enableRowSelection: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: PACKAGING_TYPES_TABLE_KEY }),
  });
  const { table } = packagingTypesTable;
  const search = table.options.meta?.search?.value ?? '';
  const rows = table.getRowModel().rows;
  const { pageIndex, pageSize } = table.getState().pagination;
  const total = table.getRowCount();

  // Keeps the search handler stable (SearchBar re-debounces on a new one) by reading the table through a ref
  const latest = useRef({ table, search, pageIndex });
  latest.current = { table, search, pageIndex };
  const handleSearch = useCallback((value: string) => {
    const { table: current, search: saved, pageIndex: page } = latest.current;
    if (value === saved) return;
    current.options.meta?.setSearch({ columnId: 'all', value });
    if (page !== 0) current.setPageIndex(0);
  }, []);

  return (
    <PageContentPanel
      header={
        <SearchBar
          key={packagingTypesTable.isLoaded ? 'loaded' : 'loading'}
          placeholder="Search packaging types..."
          defaultValue={search}
          onDebouncedChange={handleSearch}
          debounceMs={250}
        />
      }
      headerClassName="shrink-0"
      isLoading={packagingTypesTable.isLoading}
      isEmpty={rows.length === 0}
      emptyState={
        packagingTypesTable.isError ? (
          <Empty
            icon={<TriangleAlert />}
            iconColor="destructive"
            title="Couldn't load packaging types"
            description="Check your connection and try again."
            action={
              <Button variant="outline" size="sm" onClick={() => packagingTypesTable.refetch?.()}>
                Retry
              </Button>
            }
          />
        ) : search ? (
          <Empty icon={<Package />} title="No results" description="Try a different search term" />
        ) : (
          <Empty
            icon={<Package />}
            title="No packaging types yet"
            description="Add a packaging type for each box or mailer your team packs orders in."
            action={
              <Button
                size="sm"
                onClick={onAdd}
                startAdornment={<Plus className="size-4" />}
                permission={ORG_PACKAGING_TYPES.add}
              >
                Add Packaging Type
              </Button>
            }
          />
        )
      }
    >
      <div className="space-y-1 p-2">
        {rows.map(({ original: packagingType }) => (
          <SidePanelListItem
            key={packagingType.id}
            active={selectedId === packagingType.id}
            onClick={() => onSelect(packagingType.id)}
          >
            <div className="flex items-center justify-between gap-2">
              <Typography variant="body2" className="truncate font-medium">
                {packagingType.name}
              </Typography>
              <PackagingSizeText
                length={packagingType.length}
                width={packagingType.width}
                height={packagingType.height}
                className="shrink-0 text-xs text-muted-foreground"
              />
            </div>
            <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
              <StringCell value={packagingType.code} mono className="line-clamp-1" />
              <span className="shrink-0">{pluralize('item', packagingType.itemCount, true)}</span>
              {!packagingType.isActive && (
                <Badge variant="outline" className="ml-auto shrink-0">
                  Inactive
                </Badge>
              )}
            </div>
          </SidePanelListItem>
        ))}
      </div>
      {table.getPageCount() > 1 && (
        <div className="flex items-center justify-between gap-2 border-t px-3 py-2">
          <Typography variant="caption" intent="muted">
            {fmt.number(pageIndex * pageSize + 1).primary}–{fmt.number(pageIndex * pageSize + rows.length).primary} of{' '}
            {fmt.number(total).primary}
          </Typography>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Previous page"
              disabled={!table.getCanPreviousPage()}
              onClick={() => table.previousPage()}
            >
              <ChevronLeft className="size-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Next page"
              disabled={!table.getCanNextPage()}
              onClick={() => table.nextPage()}
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>
      )}
    </PageContentPanel>
  );
};
