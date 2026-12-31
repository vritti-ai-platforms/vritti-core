import { useQueryClient } from '@tanstack/react-query';
import { PO_QUOTATIONS } from '@vritti/commerce-permissions/quotations';
import { Button } from '@vritti/quantum-ui/Button';
import { type ColumnDef, CurrencyCell, DataTable, StringCell, useDataTable } from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useConfirm, useDialog, useFormatters } from '@vritti/quantum-ui/hooks';
import { SelectFilter } from '@vritti/quantum-ui/Select';
import { History, Send, Undo2 } from 'lucide-react';
import { useMemo } from 'react';
import {
  PO_QUOTATION_POSTING_CHANGES_TABLE_KEY,
  useQuotationPostingChangesTable,
  useQuotationPostingOptions,
  useRemoveQuotationPosting,
} from '@/hooks/purchasing-org/quotations';
import {
  QUOTATION_POSTING_CHANGE_LABELS,
  type QuotationDetail,
  type QuotationPostingChange,
  QuotationPostingChangeKindValues,
} from '@/schemas/quotations';
import { postingChangeSlots, QuotationPostingChangeEntry } from '../components/QuotationPostingChangeCells';
import { PostQuotationForm } from '../forms/PostQuotationForm';

// Everything the quotation's posting did — the prices it wrote beside the ones they replaced, the supplier items it
// added, the codes it changed and the MRPs it recorded — with posting it, or taking it back, as the table's action
export const QuotationPostingTab = ({ quotation }: { quotation: QuotationDetail }) => {
  const queryClient = useQueryClient();
  const fmt = useFormatters();
  const confirm = useConfirm();
  const postDialog = useDialog();
  const removeMutation = useRemoveQuotationPosting(quotation.id);
  const isPosted = !!quotation.postedAt;
  const { data: postingOptions } = useQuotationPostingOptions(quotation.id, {
    enabled: !isPosted && quotation.items.length > 0,
  });
  const tableQuery = useQuotationPostingChangesTable(quotation.id, { enabled: isPosted });
  const canPostAnywhere =
    !!postingOptions && (postingOptions.everySite.canPost || postingOptions.sites.some((site) => site.canPost));
  const blockedBy = postingOptions && !canPostAnywhere ? postingOptions.everySite.problems[0] : undefined;

  const slots = useMemo(() => postingChangeSlots(tableQuery.data?.result ?? []), [tableQuery.data]);

  const columns = useMemo<ColumnDef<QuotationPostingChange>[]>(
    () => [
      { accessorKey: 'inventoryItemName', header: 'Item', size: 220, meta: { grow: true, label: 'Item' } },
      { accessorKey: 'uomSymbol', header: 'Unit', size: 90 },
      {
        id: 'site',
        header: 'Site',
        size: 160,
        enableSorting: false,
        cell: ({ row }) =>
          row.original.kind === QuotationPostingChangeKindValues.PRICE_SET ? (
            <StringCell value={row.original.siteId === null ? 'All sites' : row.original.siteName} />
          ) : (
            <StringCell value={null} />
          ),
      },
      {
        id: 'mrp',
        header: 'MRP',
        size: 120,
        enableSorting: false,
        cell: ({ row }) => (
          <CurrencyCell
            value={row.original.kind === QuotationPostingChangeKindValues.PRICE_SET ? row.original.mrp : null}
          />
        ),
      },
      {
        id: 'change',
        header: 'Change',
        size: 440,
        enableSorting: false,
        cell: ({ row }) => <QuotationPostingChangeEntry change={row.original} fmt={fmt} slots={slots} />,
      },
    ],
    [fmt, slots],
  );

  const table = useDataTable({
    columns,
    slug: `commerce-po-quotation-${quotation.id}-posting-changes`,
    label: 'change',
    query: isPosted ? tableQuery : { data: { result: [], count: 0 } },
    enableRowSelection: false,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () =>
      queryClient.invalidateQueries({ queryKey: PO_QUOTATION_POSTING_CHANGES_TABLE_KEY(quotation.id) }),
  });

  const handleRemove = () => {
    void confirm({
      title: 'Remove the posting?',
      description: 'Its prices are removed, even ones already in use, and the previous prices apply again.',
      confirmLabel: 'Remove',
      variant: 'destructive',
      onConfirm: () => removeMutation.mutateAsync(),
    });
  };

  const postButton = (
    <Button
      size="sm"
      permission={PO_QUOTATIONS.post}
      startAdornment={<Send className="size-4" />}
      onClick={postDialog.open}
      disabled={quotation.items.length === 0 || !postingOptions || !!blockedBy}
      disabledTip={
        quotation.items.length === 0
          ? 'Add at least one line first'
          : blockedBy
            ? `${blockedBy.inventoryItemName} (${blockedBy.uomSymbol}): ${blockedBy.message}`
            : 'Checking where it can be posted'
      }
    >
      Post Quotation
    </Button>
  );

  const removeButton = (
    <Button
      size="sm"
      variant="destructive"
      permission={PO_QUOTATIONS.post}
      startAdornment={<Undo2 className="size-4" />}
      isLoading={removeMutation.isPending}
      onClick={handleRemove}
    >
      Remove Posting
    </Button>
  );

  return (
    <>
      <DataTable
        table={table}
        mode="tab"
        permission={PO_QUOTATIONS.view}
        searchConfig={{ columns: [{ id: 'inventoryItemName', label: 'Item' }] }}
        contextBar={
          <SelectFilter
            name="kind"
            label="Type"
            multiple
            options={Object.values(QuotationPostingChangeKindValues).map((kind) => ({
              label: QUOTATION_POSTING_CHANGE_LABELS[kind],
              value: kind,
            }))}
            placeholder="All"
            mode="context"
          />
        }
        filters={[
          ...(quotation.postedSites.length > 0
            ? [
                <SelectFilter
                  key="siteId"
                  name="siteId"
                  label="Site"
                  multiple
                  options={quotation.postedSites.map((site) => ({ label: site.siteName, value: site.siteId }))}
                />,
              ]
            : []),
        ]}
        toolbarActions={{ actions: isPosted ? removeButton : postButton }}
        emptyStateConfig={
          isPosted
            ? { icon: History, title: 'No changes', description: 'Nothing the posting did matches the filters.' }
            : {
                icon: Send,
                title: 'Not posted yet',
                description: 'Post this quotation to start using its prices.',
                action: postButton,
              }
        }
      />
      <Dialog
        handle={postDialog}
        icon={Send}
        title={`Post "${quotation.quotationNumber}"`}
        description="Choose the sites its prices are for, or leave it empty for all sites."
        content={(close) =>
          postingOptions ? (
            <PostQuotationForm
              quotation={quotation}
              postingOptions={postingOptions}
              onSuccess={close}
              onCancel={close}
            />
          ) : null
        }
      />
    </>
  );
};
