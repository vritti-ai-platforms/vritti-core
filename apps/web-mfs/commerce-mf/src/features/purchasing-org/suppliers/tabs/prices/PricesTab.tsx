import { PO_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { Button } from '@vritti/quantum-ui/Button';
import type { CurrencyCode } from '@vritti/quantum-ui/currency';
import { DateFilter } from '@vritti/quantum-ui/DateFilter';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useConfirm, useDataDialog, useWorkspaceTimeZone } from '@vritti/quantum-ui/hooks';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { TimelinePeriod } from '@vritti/quantum-ui/Timeline';
import { isoTodayDate } from '@vritti/quantum-ui/timezone';
import { CalendarClock, FileText, Pencil, Plus, Trash2 } from 'lucide-react';
import type React from 'react';
import { useCallback } from 'react';
import { PriceTimelineTable } from '@/components/prices/PriceTimelineTable';
import { EditPriceDialog } from '@/components/suppliers/forms/EditPriceDialog';
import {
  PO_SUPPLIER_PRICES_TABLE_KEY,
  useDeleteSupplierItemPrice,
  useSupplierPricesTable,
  useUpdateSupplierItemPrice,
} from '@/hooks/purchasing-org/suppliers';
import type { PriceTimelineRow, PriceTimelineSpan } from '@/schemas/suppliers';
import { SiteFilter } from '@/selectors/site';
import { isPriceInForce } from '@/utils/supplierPrice';
import { AddPriceDialog, type AddPricePrefill } from '../../forms/AddPriceDialog';
import { QuotationPriceDetails } from './QuotationPriceDetails';

interface PricesTabProps {
  supplierId: string;
  currencyCode: CurrencyCode;
  currencyCodes: CurrencyCode[];
}

interface EditedPrice {
  row: PriceTimelineRow;
  span: PriceTimelineSpan;
}

// The supplier's price lines at one of the purchasing organization's sites, a row per item: a bar opens the price it
// stands for (the site's own, or the one for every site) — to edit, or read-only when a quotation posted it — and a gap
// adds a price there
export const PricesTab: React.FC<PricesTabProps> = ({ supplierId, currencyCode, currencyCodes }) => {
  const today = isoTodayDate(useWorkspaceTimeZone());
  const pricesQuery = useSupplierPricesTable(supplierId);
  // a gap's price starts prefilled; the toolbar's starts empty
  const addDialog = useDataDialog<AddPricePrefill | null>();
  const editDialog = useDataDialog<EditedPrice>();
  const quotationDialog = useDataDialog<EditedPrice>();
  // the site the rows on screen are read at (the server's copy of the table's context)
  const siteId = pricesQuery.data?.state.filters.context.find((condition) => condition.field === 'site')?.value;

  const openAdd = addDialog.open;
  const openEdit = editDialog.open;
  const openQuotation = quotationDialog.open;
  // a price a quotation posted opens read-only; it changes only through the quotation
  const openSpan = useCallback(
    (row: PriceTimelineRow, span: PriceTimelineSpan) =>
      span.quotationId ? openQuotation({ row, span }) : openEdit({ row, span }),
    [openEdit, openQuotation],
  );
  const addInGap = useCallback(
    (row: PriceTimelineRow, gap: TimelinePeriod) =>
      openAdd({
        supplierItemId: row.supplierItemId,
        siteId: typeof siteId === 'string' ? siteId : undefined,
        validFrom: gap.from && gap.from > today ? gap.from : today,
        validTo: gap.to ?? undefined,
      }),
    [siteId, today, openAdd],
  );

  const addPrice = (
    <Button
      shortcut="n"
      size="sm"
      permission={PO_SUPPLIERS.prices.add}
      startAdornment={<Plus className="size-4" />}
      onClick={() => openAdd(null)}
    >
      Add Price
    </Button>
  );

  return (
    <>
      <PriceTimelineTable
        axis="supplier"
        query={pricesQuery}
        slug={`commerce-po-supplier-${supplierId}-prices`}
        queryKey={PO_SUPPLIER_PRICES_TABLE_KEY(supplierId)}
        permission={PO_SUPPLIERS.prices.view}
        mrpViewPermission={PO_SUPPLIERS.prices.view}
        contextBar={
          <>
            <SiteFilter name="site" label="Site" mode="context" clearable={false} selectFirst />
            <DateFilter name="asOf" label="As of" mode="context" defaultToToday />
          </>
        }
        onSpanClick={openSpan}
        onGapClick={addInGap}
        toolbarActions={addPrice}
        emptyStateConfig={{
          icon: CalendarClock,
          title: 'No price lines',
          description: siteId
            ? 'The supplier sells no items yet. Add one on its Items tab, then price it here.'
            : 'Add a site to this purchasing organization to price its items.',
          action: siteId ? addPrice : undefined,
        }}
      />
      <Dialog
        handle={addDialog}
        icon={CalendarClock}
        title="Add Price"
        description="A price of the purchasing organization: one every site of it pays, or one site's own, which it pays instead."
        className="max-w-3xl"
        render={(close, prefill) => (
          <AddPriceDialog
            supplierId={supplierId}
            currencyCode={currencyCode}
            currencyCodes={currencyCodes}
            prefill={prefill ?? undefined}
            onSuccess={close}
            onCancel={close}
          />
        )}
      />
      <Dialog
        handle={editDialog}
        icon={Pencil}
        title={({ row }) => `${row.inventoryItemName} · Price`}
        description={({ span }) => priceLevel(span)}
        className="max-w-3xl"
        render={(close, { row, span }) => (
          <EditPriceDialog
            useUpdatePrice={useUpdateSupplierItemPrice}
            mrpPermission={PO_SUPPLIERS.prices.edit}
            supplierId={supplierId}
            itemId={row.supplierItemId}
            inventoryItemId={row.inventoryItemId}
            uomId={row.uomId}
            currencyCodes={currencyCodes}
            price={{ ...span, id: span.priceId }}
            inForcePermission={PO_SUPPLIERS.prices.editInForce}
            deleteAction={
              <DeletePriceButton
                supplierId={supplierId}
                supplierItemId={row.supplierItemId}
                span={span}
                today={today}
                onDeleted={close}
              />
            }
            onSuccess={close}
            onCancel={close}
          />
        )}
      />
      <Dialog
        handle={quotationDialog}
        icon={FileText}
        title={({ row }) => `${row.inventoryItemName} · Price`}
        description={({ span }) => priceLevel(span)}
        className="max-w-3xl"
        render={(close, { row, span }) => <QuotationPriceDetails row={row} span={span} onClose={close} />}
      />
    </>
  );
};

// Whom a price is for: the site's own, or every site of the purchasing organization
function priceLevel(span: PriceTimelineSpan): string {
  return span.isSiteOwn
    ? "This site's own price, which it pays instead of the one for every site."
    : 'The price every site of the purchasing organization pays, unless one has its own.';
}

interface DeletePriceButtonProps {
  supplierId: string;
  supplierItemId: string;
  span: PriceTimelineSpan;
  today: string;
  onDeleted: () => void;
}

// Deletes a scheduled price, or one in force for a user who may (Delete Prices in Force); without that it only ends,
// by its end date
const DeletePriceButton: React.FC<DeletePriceButtonProps> = ({
  supplierId,
  supplierItemId,
  span,
  today,
  onDeleted,
}) => {
  const confirm = useConfirm();
  const mayDeleteInForce = usePermission(PO_SUPPLIERS.prices.deleteInForce).available;
  const inForce = isPriceInForce(span, today);
  const deleteMutation = useDeleteSupplierItemPrice(supplierId, supplierItemId, { onSuccess: onDeleted });
  return (
    <Button
      type="button"
      variant="destructive"
      permission={PO_SUPPLIERS.prices.delete}
      startAdornment={<Trash2 className="size-4" />}
      disabled={inForce && !mayDeleteInForce}
      disabledTip="Already in force — set an end date instead"
      isLoading={deleteMutation.isPending}
      onClick={() => {
        void confirm({
          title: inForce ? 'Delete this price in force?' : 'Delete scheduled price?',
          description: inForce
            ? 'It goes from the days it was in force too; the previous price re-opens when the windows are contiguous.'
            : 'The previous price re-opens when the windows are contiguous.',
          confirmLabel: 'Delete',
          variant: 'destructive',
          onConfirm: () => deleteMutation.mutateAsync(span.priceId),
        });
      }}
    >
      Delete
    </Button>
  );
};
