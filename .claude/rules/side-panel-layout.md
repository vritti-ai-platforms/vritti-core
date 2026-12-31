---
description: When to use PageContent, and how a list beside its details is written
paths:
  - "apps/core-web/src/**/*.tsx"
  - "apps/web-mfs/*/src/**/*.tsx"
---

# Side-panel layout — `PageContent` + `PageContentPanel` + `PageContentDetails`

## Choose the layout first

`PageContent` draws a white card with a border. It is only for **a list on the left with the picked record's details on
the right**.

| The screen holds | Write |
|---|---|
| Only a table, on a page | `<DataTable mode="page">` straight on the page |
| Only a table, in a tab | `<DataTable mode="tab">` straight in the tab |
| A list and the picked record's details | `PageContent` with a `PageContentPanel` and a `PageContentDetails` |
| Fields, sections or cards | `DetailSection` / `Card`, never `PageContent` |

```tsx
// WRONG — no list panel, so the table sits in a box inside a box
<PageContent mode="tab"><PageContentDetails><UnitsTable mode="fill" /></PageContentDetails></PageContent>

// CORRECT
<UnitsTable mode="tab" />
```

A table component used in both places takes `mode` from its caller: `fill` or `compact` inside the details, `tab` or
`page` on its own. It never fixes one itself.

## `PageContent` mode

| Above the box | Mode |
|---|---|
| The page header | none |
| A tab strip | `tab` |
| A step bar | `stepper` |

`tab` keeps its own height inside `Tabs`: never add `contentClassName="block"` for it, and never use `stepper` where
there are no steps.

## Who loads what

- The page or tab holds **only the selected id**. It loads no list and passes no record.
- The list panel loads the list. The details panel loads its own record by that id.
- Never `.find()` the selected record in a loaded list. If there is no "get one" endpoint, add one.

```tsx
export const CategoriesTab = () => {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  return (
    <PageContent mode="tab">
      <CategoryListPanel selectedId={selectedId} onSelect={setSelectedId} />
      <CategoryDetailPanel categoryId={selectedId} onDeleted={() => setSelectedId(null)} />
    </PageContent>
  );
};
```

## List panel

```tsx
const [searchQuery, setSearchQuery] = useState('');
const { data: categories = [], isLoading, isError, refetch } = useCategories(searchQuery); // search is in the query key

<PageContentPanel
  header={<SearchBar placeholder="Search categories..." onDebouncedChange={setSearchQuery} debounceMs={250} />}
  headerClassName="shrink-0"
  isLoading={isLoading}
  isError={isError}
  errorTitle="Couldn't load categories"
  onRetry={refetch}
  isEmpty={categories.length === 0}
  emptyState={<Empty icon={<FolderTree />} title={searchQuery ? 'No results' : 'No categories'} />}
>
```

- Search goes to the server. Never `.filter()` loaded rows, however short the list.
- Rows are `SidePanelListItem`, or a `TreeView` for a hierarchy.
- A paged list keeps its search and page in table state instead (`PackagingTypesListPanel`).

## Details panel

```tsx
const { data: category, isLoading, isError, refetch } = useCategoryById(categoryId); // enabled: available && !!id

<PageContentDetails
  isLoading={isLoading}
  loadingContent={<CategoryDetailPanelSkeleton />}
  isError={isError}
  errorTitle="Couldn't load this category"
  onRetry={refetch}
  isEmpty={!category}
  emptyState={<Empty icon={<FolderTree />} title="Select a category" />}
>
  {category ? <CategoryDetailContent category={category} /> : null}
</PageContentDetails>
```

- `isEmpty` means nothing is loaded (`!category`), not that nothing is picked. The error shows only while it is true.
- Never `isLoading={isLoading || !category}`: after a failed load the skeleton would stay forever.
- The error block is the panel's own. Never write an `Empty` with a Retry button by hand.

## After a change

- Adding from the list selects the new record: the form's `onSuccess` hands back its id.
- Adding a child from the details keeps the parent open.
- Deleting clears the selection, and the delete hook drops the record's cached query (`removeQueries`) so it isn't
  fetched again as a 404.
