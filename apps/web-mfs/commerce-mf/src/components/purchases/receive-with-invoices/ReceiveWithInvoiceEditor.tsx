import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@vritti/quantum-ui/Card';
import { useContextState } from '@vritti/quantum-ui/ContextBar';
import type { CurrencyCode, CurrencyValue } from '@vritti/quantum-ui/currency';
import { DatePicker } from '@vritti/quantum-ui/Date';
import { DateTimePicker } from '@vritti/quantum-ui/DateTime';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import Decimal from '@vritti/quantum-ui/decimal';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { useConfirm, useDialog, useWorkspaceCurrency, useWorkspaceTimeZone } from '@vritti/quantum-ui/hooks';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import { CurrencySelector } from '@vritti/quantum-ui/selects/currency';
import { buildSlug } from '@vritti/quantum-ui/slug';
import { TextArea } from '@vritti/quantum-ui/TextArea';
import { TextField } from '@vritti/quantum-ui/TextField';
import { Typography } from '@vritti/quantum-ui/Typography';
import { isoTodayDate } from '@vritti/quantum-ui/timezone';
import { zodResolver } from '@vritti/quantum-ui/zod';
import { Plus, ReceiptText, Save, Send, Trash2 } from 'lucide-react';
import type React from 'react';
import { useEffect, useMemo } from 'react';
import { type DefaultValues, useFieldArray, useForm, useWatch } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { ExchangeRateUsageValues, useProposedExchangeRate } from '@/hooks/shared/useProposedExchangeRate';
import {
  buildReceiveWithInvoiceSchema,
  type ReceiveWithInvoiceDetail,
  type ReceiveWithInvoiceFormData,
  type ReceiveWithInvoiceFormValues,
  type ReceiveWithInvoicePayload,
  receiveWithInvoiceSourceId,
  receiveWithInvoiceSourceLabel,
} from '@/schemas/receive-with-invoices';
import { currenciesDefaultFirst, SupplierPickerModeValues } from '@/schemas/suppliers';
import { LocationSelector } from '@/selectors/location';
import { PurchasingOrganizationSelector } from '@/selectors/purchasing-organization';
import type { SupplierPickerOption } from '@/selectors/supplier';
import { rateOfRatio, ratioOfRate } from '@/utils/exchangeRatio';
import type { ReceivingBinding } from '../bindings';
import { PartOfPurchaseChips } from '../PartOfPurchaseChips';
import { ReceiveWithInvoiceLineDialog } from './ReceiveWithInvoiceLineDialog';
import { ReceiveWithInvoiceLinesTable } from './ReceiveWithInvoiceLinesTable';
import { ReceiveWithInvoiceTotalsCard } from './ReceiveWithInvoiceTotalsCard';
import { invoiceAmount, receiveWithInvoiceTotals } from './receiveWithInvoiceLines';

const FORM_ID = 'receive-with-invoice-form';

// An amount the API sends as zero for one that is not set, left empty in the form
function enteredAmount(amount: CurrencyValue): CurrencyValue | undefined {
  return new Decimal(amount.value).isZero() ? undefined : amount;
}

// A saved draft as the form edits it; amounts the API sends as zero are left empty
function draftFormValues(invoice: ReceiveWithInvoiceDetail): DefaultValues<ReceiveWithInvoiceFormValues> {
  return {
    purchasingOrganizationId: invoice.purchasingOrganizationId ?? undefined,
    supplierId: invoice.supplierId,
    documentNumber: invoice.documentNumber,
    documentDate: invoice.documentDate,
    taxDate: invoice.taxDate ?? invoice.documentDate,
    currencyCode: invoice.currencyCode,
    exchangeRate: invoice.exchangeRate ? rateOfRatio(invoice.exchangeRate) : undefined,
    receivedDate: invoice.receivedDate,
    defaultLocationId: invoice.defaultLocationId,
    supplierDeliveryNoteNumber: invoice.supplierDeliveryNoteNumber ?? '',
    notes: invoice.notes ?? '',
    lines: invoice.lines.map((line) => ({
      sourceId: line.allocationId ?? line.purchaseOrderItemId,
      allocationId: line.allocationId ?? undefined,
      purchaseOrderItemId: line.allocationId === null ? line.purchaseOrderItemId : undefined,
      quantity: line.quantity,
      freeQty: line.freeQty,
      unitPrice: line.contentPrice ? line.contentPrice.unitPrice : line.unitPrice,
      pricedByContent: line.contentPrice !== null,
      contentUomSymbol: line.contentPrice?.uomSymbol,
      contentQty: line.contentQty ?? undefined,
      size: line.size ?? undefined,
      discountAmount: enteredAmount(line.discountAmount),
      taxAmount: enteredAmount(line.taxAmount),
      lotNumber: line.lotNumber ?? '',
      expiryDate: line.expiryDate,
      manufacturingDate: line.manufacturingDate,
      mrp: enteredAmount(line.mrp),
      locationId: line.locationId ?? undefined,
    })),
  };
}

interface ReceiveWithInvoiceEditorProps {
  binding: ReceivingBinding;
  // The draft being edited; a new invoice is entered without it
  invoice?: ReceiveWithInvoiceDetail;
  // A new invoice's supplier, when it is opened for one
  supplierId?: string;
  // The invoice's site, where the session has none
  siteId?: string;
}

// `…/purchases/receive-with-invoices/new` and a draft's `…/receive-with-invoices/<number~id>` — the supplier's
// invoice entered once with the goods it brings: its header, where the goods are put, and a line per item and batch
// picked from the supplier's released allocations bought without an order and its confirmed order lines invoiced with the goods. Saving keeps it as a draft; posting receives the goods and posts the
// invoice together
export const ReceiveWithInvoiceEditor: React.FC<ReceiveWithInvoiceEditorProps> = ({
  binding,
  invoice,
  supplierId,
  siteId,
}) => {
  const { permissions, SupplierSelector, receiveWithInvoices } = binding;
  const navigate = useNavigate();
  const confirm = useConfirm();
  const lineDialog = useDialog();
  const leCurrencyCode = useWorkspaceCurrency();
  const invoiceSiteId = invoice?.siteId ?? siteId;
  const canSetMrp = usePermission(binding.mrpEditPermission).available;
  const schema = useMemo(() => buildReceiveWithInvoiceSchema({ leCurrencyCode }), [leCurrencyCode]);
  const today = isoTodayDate(useWorkspaceTimeZone(invoiceSiteId));
  const form = useForm<ReceiveWithInvoiceFormValues, unknown, ReceiveWithInvoiceFormData>({
    resolver: zodResolver(schema),
    defaultValues: invoice
      ? draftFormValues(invoice)
      : {
          supplierId,
          documentNumber: '',
          documentDate: today,
          taxDate: today,
          receivedDate: new Date().toISOString(),
          supplierDeliveryNoteNumber: '',
          notes: '',
          lines: [],
        },
  });
  const {
    append: appendLine,
    update: updateLine,
    remove: removeLine,
    replace: replaceLines,
  } = useFieldArray({
    control: form.control,
    name: 'lines',
  });
  const purchasingOrganizationId = useWatch({ control: form.control, name: 'purchasingOrganizationId' });
  const [pickedSupplierId, currencyCode, exchangeRate, lines] = useWatch({
    control: form.control,
    name: ['supplierId', 'currencyCode', 'exchangeRate', 'lines'],
  });
  // The supplier picked, whose currencies the invoice can be in, its default first
  const supplierPicker = useContextState<SupplierPickerOption>({});
  const supplierCurrencies: CurrencyCode[] = supplierPicker.selectedOption
    ? currenciesDefaultFirst(supplierPicker.selectedOption.additionals)
    : [];
  const needsExchangeRate = !!currencyCode && currencyCode !== leCurrencyCode;
  // The rate starts from the organization's rate in force on the document's date, until another is typed
  const documentDate = useWatch({ control: form.control, name: 'documentDate' });
  const proposedRate = useProposedExchangeRate(
    ExchangeRateUsageValues.INVOICE,
    { from: currencyCode, to: leCurrencyCode },
    documentDate,
  );
  useEffect(() => {
    if (proposedRate === undefined || form.getFieldState('exchangeRate').isDirty) return;
    form.setValue('exchangeRate', proposedRate);
  }, [proposedRate, form]);

  const openLinesQuery = receiveWithInvoices.useOpenLines({
    supplierId: pickedSupplierId,
    siteId: invoiceSiteId,
    excludeInvoiceId: invoice?.supplierBillingId,
  });
  const openLines = openLinesQuery.data ?? [];
  // Each line shows the item and the purchase or PO of the open line it receives
  const tableLines = useMemo(() => {
    const openLinesById = new Map(openLines.map((open) => [receiveWithInvoiceSourceId(open), open]));
    return lines.map((line) => {
      const open = openLinesById.get(line.sourceId);
      return {
        ...line,
        ...(line.pricedByContent && line.contentUomSymbol && line.unitPrice
          ? { unitPrice: undefined, contentPrice: { unitPrice: line.unitPrice, uomSymbol: line.contentUomSymbol } }
          : {}),
        inventoryItemName: open?.inventoryItemName,
        uomSymbol: open?.uomSymbol,
        reference: open && receiveWithInvoiceSourceLabel(open),
      };
    });
  }, [lines, openLines]);
  const totals = receiveWithInvoiceTotals(tableLines, currencyCode ?? leCurrencyCode);
  const isDirty = form.formState.isDirty;
  const linesError = form.formState.errors.lines?.message ?? form.formState.errors.lines?.root?.message;

  const createMutation = receiveWithInvoices.useCreate({
    onSuccess: (response, variables) =>
      navigate(`../${buildSlug(variables.documentNumber, response.data.supplierBillingId)}`, {
        relative: 'path',
        replace: true,
      }),
  });
  const updateMutation = receiveWithInvoices.useUpdate({ onSuccess: () => form.reset(form.getValues()) });
  const postMutation = receiveWithInvoices.usePost();
  const discardMutation = receiveWithInvoices.useDiscard({ onSuccess: () => navigate('../..', { relative: 'path' }) });

  // The tax date follows the invoice date until it is picked
  const followDocumentDate = (date: string | null) => {
    if (date && !form.getFieldState('taxDate').isDirty) form.setValue('taxDate', date);
  };

  // A newly picked supplier sets the currency to its default and starts the lines over, since they are picked from its
  // allocations; the supplier the editor opens with (reported as it loads, before the field holds anything else) keeps
  // both
  const handleSupplierSelect = (option: SupplierPickerOption | null) => {
    const changed = (option?.value ?? undefined) !== form.getValues('supplierId');
    if (changed) replaceLines([]);
    if (option && (changed || !form.getValues('currencyCode'))) {
      form.setValue('currencyCode', option.additionals.currencyCode, { shouldValidate: true });
    }
  };

  // The invoice as the API takes it: every amount in the invoice currency, the MRP only where the user may set it
  const toPayload = (data: ReceiveWithInvoiceFormData): ReceiveWithInvoicePayload => ({
    siteId: invoice ? undefined : siteId,
    purchasingOrganizationId: data.purchasingOrganizationId,
    supplierId: data.supplierId,
    documentNumber: data.documentNumber,
    documentDate: data.documentDate,
    taxDate: data.taxDate,
    currencyCode: data.currencyCode,
    exchangeRate:
      data.currencyCode === leCurrencyCode || data.exchangeRate === undefined
        ? undefined
        : ratioOfRate(data.exchangeRate),
    receivedDate: data.receivedDate,
    defaultLocationId: data.defaultLocationId,
    supplierDeliveryNoteNumber: data.supplierDeliveryNoteNumber || undefined,
    notes: data.notes || undefined,
    lines: data.lines.map((line) => ({
      allocationId: line.allocationId,
      purchaseOrderItemId: line.purchaseOrderItemId,
      quantity: line.quantity,
      freeQty: line.freeQty,
      unitPrice: { currency: data.currencyCode, value: line.unitPrice.value },
      pricedByContent: line.pricedByContent,
      size: line.size,
      discountAmount: invoiceAmount(line.discountAmount, data.currencyCode),
      taxAmount: invoiceAmount(line.taxAmount, data.currencyCode),
      lotNumber: line.lotNumber || undefined,
      expiryDate: line.expiryDate || undefined,
      manufacturingDate: line.manufacturingDate || undefined,
      mrp: canSetMrp ? invoiceAmount(line.mrp, leCurrencyCode) : undefined,
      locationId: line.locationId,
    })),
  });

  // Confirms and posts the saved draft: its receipts land in stock and its invoice settles their cost
  const handlePost = (draft: ReceiveWithInvoiceDetail) => {
    void confirm({
      title: `Post ${draft.documentNumber}?`,
      description:
        'The goods land in stock at their locations, the purchases move on, and the invoice is posted. Holds it ' +
        'raises do not stop posting but keep it from being paid until released. This cannot be undone.',
      confirmLabel: 'Post',
      onConfirm: () => postMutation.mutateAsync(draft.supplierBillingId),
    });
  };

  // Confirms and discards the draft with the receipts and deliveries it created
  const handleDiscard = (draft: ReceiveWithInvoiceDetail) => {
    void confirm({
      title: `Discard ${draft.documentNumber}?`,
      description:
        'The draft invoice, its draft receipts and their deliveries are deleted, and an order it created is removed ' +
        'when nothing else uses it. The allocations stay open. This cannot be undone.',
      confirmLabel: 'Discard',
      variant: 'destructive',
      onConfirm: () => discardMutation.mutateAsync(draft.supplierBillingId),
    });
  };

  const saveMutation = invoice ? updateMutation : createMutation;
  const fields = (
    <>
      <FormSection title="Supplier & Site">
        <PurchasingOrganizationSelector
          name="purchasingOrganizationId"
          selectFirst
          onOptionSelect={() => {
            if (!invoice) form.resetField('supplierId');
          }}
        />
        <SupplierSelector
          key={purchasingOrganizationId}
          name="supplierId"
          mode={SupplierPickerModeValues.RECEIPT}
          purchasingOrganizationId={purchasingOrganizationId}
          context={supplierPicker}
          onOptionSelect={handleSupplierSelect}
          disabled={!!invoice}
          disabledTip="A saved invoice keeps its supplier; discard it to invoice another"
        />
        <LocationSelector
          name="defaultLocationId"
          label="Default Location"
          siteId={binding.spansSites ? invoiceSiteId : undefined}
          description="Where the goods are put unless a line names its own"
        />
      </FormSection>
      <FormSection title="Invoice">
        <TextField name="documentNumber" label="Invoice Number" placeholder="As printed by the supplier" />
        <DatePicker name="documentDate" label="Invoice Date" onChange={followDocumentDate} />
        <DatePicker name="taxDate" label="Tax Date" description="Follows the invoice date until changed" />
        <CurrencySelector
          name="currencyCode"
          includeCodes={supplierCurrencies}
          disabled={supplierCurrencies.length < 2}
          disabledTip={
            supplierCurrencies.length
              ? `This supplier trades only in ${supplierCurrencies[0]}`
              : 'Select a supplier to choose from its currencies'
          }
          placeholder={supplierCurrencies.length ? 'Select currency' : 'Select a supplier first'}
        />
        {needsExchangeRate && (
          <TextField
            name="exchangeRate"
            label={`1 ${currencyCode} in ${leCurrencyCode}`}
            type="number"
            placeholder="e.g. 83.25"
            positive
            nonZero
          />
        )}
      </FormSection>
      <FormSection title="Goods">
        <DateTimePicker name="receivedDate" label="Received" />
        <TextField name="supplierDeliveryNoteNumber" label="Delivery Note No." />
        <TextArea name="notes" label="Notes" placeholder="e.g. Two cartons damaged in transit" />
      </FormSection>
    </>
  );

  const lineEditing = useMemo(
    () => ({
      permission: permissions.receive,
      renderEdit: (index: number, close: () => void) => (
        <ReceiveWithInvoiceLineDialog
          binding={binding}
          openLines={openLines}
          currencyCode={currencyCode ?? leCurrencyCode}
          siteId={invoiceSiteId}
          line={lines[index]}
          onSave={(line) => {
            updateLine(index, line);
            close();
          }}
          onCancel={close}
        />
      ),
      onRemove: removeLine,
    }),
    [
      permissions.receive,
      binding,
      openLines,
      currencyCode,
      leCurrencyCode,
      invoiceSiteId,
      lines,
      updateLine,
      removeLine,
    ],
  );

  const addLineAction = (
    <Button
      shortcut="n"
      type="button"
      size="sm"
      variant="outline"
      permission={permissions.receive}
      startAdornment={<Plus className="size-4" />}
      onClick={lineDialog.open}
      disabled={!pickedSupplierId || !currencyCode}
      disabledTip="Pick the supplier and the invoice currency first."
    >
      Add Line
    </Button>
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={invoice ? invoice.documentNumber : 'New Receive with Invoice'}
        titleSlot={
          invoice && (
            <div className="flex items-center gap-2">
              <Badge variant="secondary">Draft</Badge>
              <PartOfPurchaseChips purchases={invoice.purchases} />
            </div>
          )
        }
        description={
          invoice
            ? `Receive with Invoice from ${invoice.supplierName}`
            : 'A supplier invoice that comes with the goods: receive them and enter the invoice in one go'
        }
        actions={
          <div className="flex items-center gap-2">
            {invoice && (
              <Button
                size="sm"
                variant="outline"
                permission={permissions.receive}
                startAdornment={<Trash2 className="size-4" />}
                onClick={() => handleDiscard(invoice)}
                isLoading={discardMutation.isPending}
              >
                Discard
              </Button>
            )}
            <Button
              type="submit"
              form={FORM_ID}
              size="sm"
              variant={invoice ? 'outline' : 'default'}
              permission={permissions.receive}
              startAdornment={<Save className="size-4" />}
              isLoading={saveMutation.isPending}
              disabled={!!invoice && !isDirty}
              disabledTip="No changes to save"
            >
              Save Draft
            </Button>
            {invoice && (
              <Button
                size="sm"
                permission={permissions.receive}
                startAdornment={<Send className="size-4" />}
                onClick={() => handlePost(invoice)}
                isLoading={postMutation.isPending}
                disabled={isDirty}
                disabledTip="Save your changes before posting"
              >
                Post
              </Button>
            )}
          </div>
        }
      />

      {invoice ? (
        <Form
          id={FORM_ID}
          form={form}
          mutation={updateMutation}
          transformSubmit={(data) => ({ invoiceId: invoice.supplierBillingId, data: toPayload(data) })}
          className="flex flex-col gap-6"
        >
          {fields}
        </Form>
      ) : (
        <Form
          id={FORM_ID}
          form={form}
          mutation={createMutation}
          transformSubmit={toPayload}
          className="flex flex-col gap-6"
        >
          {fields}
        </Form>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Lines</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <ReceiveWithInvoiceLinesTable
            lines={tableLines}
            currencyCode={currencyCode ?? leCurrencyCode}
            isLoading={openLinesQuery.isLoading}
            toolbarAction={addLineAction}
            editing={lineEditing}
          />
          {linesError && (
            <Typography variant="caption" intent="error">
              {linesError}
            </Typography>
          )}
        </CardContent>
      </Card>

      <ReceiveWithInvoiceTotalsCard totals={totals} exchangeRate={needsExchangeRate ? exchangeRate : undefined} />

      <Dialog
        handle={lineDialog}
        icon={ReceiptText}
        title="Add Line"
        description="An item and batch the invoice brings, from the supplier's open allocations and order lines at this site."
        className="max-w-2xl"
        content={(close) => (
          <ReceiveWithInvoiceLineDialog
            binding={binding}
            openLines={openLines}
            currencyCode={currencyCode ?? leCurrencyCode}
            siteId={invoiceSiteId}
            onSave={(line) => {
              appendLine(line);
              form.clearErrors('lines');
              close();
            }}
            onCancel={close}
          />
        )}
      />
    </div>
  );
};
