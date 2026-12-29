import { useFeaturePaths } from '@vritti/platform-ui';
import { Alert } from '@vritti/quantum-ui/Alert';
import { Button } from '@vritti/quantum-ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@vritti/quantum-ui/Card';
import { type CurrencyCode, isCurrencyCode } from '@vritti/quantum-ui/currency';
import { DatePicker } from '@vritti/quantum-ui/Date';
import { DateTimePicker } from '@vritti/quantum-ui/DateTime';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { useDialog, useWorkspaceCurrency } from '@vritti/quantum-ui/hooks';
import { uniq } from '@vritti/quantum-ui/lodash';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import type { SelectOption } from '@vritti/quantum-ui/Select';
import { TextField } from '@vritti/quantum-ui/TextField';
import { Typography } from '@vritti/quantum-ui/Typography';
import { zodResolver } from '@vritti/quantum-ui/zod';
import { ListChecks, PackageCheck, Plus, Truck } from 'lucide-react';
import type React from 'react';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ExchangeRateUsageValues, useProposedExchangeRates } from '@/hooks/shared/useProposedExchangeRate';
import {
  buildDirectReceiptSchema,
  type CreateDirectReceiptPayload,
  type DirectReceiptFormData,
  type DirectReceiptFormValues,
  type DirectReceiptOpenLine,
} from '@/schemas/direct-receipts';
import { SupplierPickerModeValues } from '@/schemas/suppliers';
import { PurchasingOrganizationSelector } from '@/selectors/purchasing-organization';
import { ratioOfRate } from '@/utils/exchangeRatio';
import { goodsReceiptPath } from '@/utils/featurePaths';
import type { ReceivingBinding } from '../bindings';
import { DirectReceiptLineDialog } from './DirectReceiptLineDialog';
import { DirectReceiptLinesTable } from './DirectReceiptLinesTable';

const FORM_ID = 'direct-receipt-form';

// `…/purchases/direct-receipts/new` — what a supplier received directly delivered against released items of the site's
// open purchases: the supplier, when and on which delivery note it arrived, and a line per allocation it brings, priced
// where the allocation has no price. Creating it orders the lines on a confirmed PO per currency and drafts the goods
// receipt, which opens next to be checked and posted
export const NewDirectReceipt: React.FC<{ binding: ReceivingBinding }> = ({ binding }) => {
  const [searchParams] = useSearchParams();
  const siteId = binding.spansSites ? (searchParams.get('siteId') ?? undefined) : undefined;
  const supplierId = searchParams.get('supplierId') ?? undefined;
  const needsSite = binding.spansSites && !siteId;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="New Direct Receipt"
        description="Goods a supplier delivered against released items, received without a purchase order sent first"
        actions={
          <Button
            type="submit"
            form={FORM_ID}
            size="sm"
            permission={binding.permissions.receive}
            startAdornment={<PackageCheck className="size-4" />}
            disabled={needsSite}
            disabledTip="Open a direct receipt from a purchase, or pick the site in the purchases list first."
          >
            Create Receipt
          </Button>
        }
      />
      {needsSite ? (
        <Alert
          variant="warning"
          title="No site picked"
          description="Open a direct receipt from a purchase, or pick the site in the purchases list first."
        />
      ) : (
        <DirectReceiptEditor binding={binding} siteId={siteId} supplierId={supplierId} />
      )}
    </div>
  );
};

interface DirectReceiptEditorProps {
  binding: ReceivingBinding;
  // The receipt's site, where the session has none
  siteId?: string;
  supplierId?: string;
}

// The receipt's form: its header, a rate per foreign currency its lines are priced in, and its lines
const DirectReceiptEditor: React.FC<DirectReceiptEditorProps> = ({ binding, siteId, supplierId }) => {
  const { permissions, SupplierSelector, directReceipts } = binding;
  const navigate = useNavigate();
  const featurePaths = useFeaturePaths();
  const lineDialog = useDialog();
  const leCurrencyCode = useWorkspaceCurrency();
  // The open lines are only known once the supplier is picked, so the schema reads them as they load
  const openLinesRef = useRef(new Map<string, DirectReceiptOpenLine>());
  const schema = useMemo(() => buildDirectReceiptSchema({ findOpenLine: (id) => openLinesRef.current.get(id) }), []);

  const form = useForm<DirectReceiptFormValues, unknown, DirectReceiptFormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      supplierId,
      receivedDate: new Date().toISOString(),
      supplierDeliveryNoteNumber: '',
      exchangeRates: [],
      lines: [],
    },
  });
  const { append, update, remove, replace } = useFieldArray({ control: form.control, name: 'lines' });
  const purchasingOrganizationId = useWatch({ control: form.control, name: 'purchasingOrganizationId' });
  const [pickedSupplierId, lines, exchangeRates] = useWatch({
    control: form.control,
    name: ['supplierId', 'lines', 'exchangeRates'],
  });
  const lastSupplierIdRef = useRef<string | undefined>(pickedSupplierId);

  const openLinesQuery = directReceipts.useOpenLines({
    supplierId: pickedSupplierId,
    purchasingOrganizationId,
    siteId,
  });
  const openLines = useMemo(() => openLinesQuery.data ?? [], [openLinesQuery.data]);
  const openLinesById = useMemo(() => new Map(openLines.map((open) => [open.allocationId, open])), [openLines]);
  openLinesRef.current = openLinesById;
  const takenAllocationIds = lines.map((line) => line.allocationId);
  const receivable = openLines.filter(
    (open) => open.receiveBlockedReason === null && !takenAllocationIds.includes(open.allocationId),
  );

  // One rate per currency other than the legal entity's that the lines are priced in, keeping rates already entered
  const foreignCurrencies = uniq(
    lines
      .map((line) => openLinesById.get(line.allocationId)?.unitPrice.currency)
      .filter((code): code is CurrencyCode => !!code && code !== leCurrencyCode),
  );
  const currencyKey = foreignCurrencies.join(',');
  useEffect(() => {
    const values = form.getValues();
    const codes = currencyKey ? currencyKey.split(',').filter(isCurrencyCode) : [];
    // A new currency's rate starts empty, which only a reset (taking partial values) can hold
    form.reset(
      {
        ...values,
        exchangeRates: codes.map(
          (code) => values.exchangeRates.find((rate) => rate.currencyCode === code) ?? { currencyCode: code },
        ),
      },
      { keepDefaultValues: true, keepDirty: true, keepTouched: true, keepErrors: true },
    );
  }, [currencyKey, form]);
  const receivedDate = useWatch({ control: form.control, name: 'receivedDate' });
  // Each rate starts from the organization's rate in force, until another is typed
  const proposedRates = useProposedExchangeRates(
    ExchangeRateUsageValues.PURCHASING,
    foreignCurrencies.map((currencyCode) => ({ from: currencyCode, to: leCurrencyCode })),
    receivedDate,
  );
  useEffect(() => {
    proposedRates.forEach((rate, index) => {
      const name = `exchangeRates.${index}.rate` as const;
      if (rate === undefined || form.getValues(name) !== undefined || form.getFieldState(name).isDirty) return;
      form.setValue(name, rate);
    });
  }, [proposedRates, form]);

  const tableLines = lines.map((line) => {
    const open = openLinesById.get(line.allocationId);
    return {
      ...line,
      inventoryItemName: open?.inventoryItemName,
      purchaseNumber: open?.purchaseNumber,
      uomSymbol: open?.uomSymbol,
      ...(open?.isPriced
        ? { unitPrice: open.unitPrice, contentPrice: open.contentPrice }
        : line.pricedByContent && line.contentUomSymbol && line.unitPrice
          ? { unitPrice: undefined, contentPrice: { unitPrice: line.unitPrice, uomSymbol: line.contentUomSymbol } }
          : { unitPrice: line.unitPrice, contentPrice: null }),
    };
  });
  const linesError = form.formState.errors.lines?.message ?? form.formState.errors.lines?.root?.message;

  const createMutation = directReceipts.useCreate({
    onSuccess: (response) => {
      const receiptPath = goodsReceiptPath(featurePaths, response.data);
      if (receiptPath) navigate(receiptPath);
    },
  });

  // Another supplier starts the lines over, since they are picked from its allocations
  const handleSupplierSelect = (option: SelectOption | null) => {
    const nextSupplierId = option ? String(option.value) : undefined;
    if (nextSupplierId !== lastSupplierIdRef.current) replace([]);
    lastSupplierIdRef.current = nextSupplierId;
  };

  // Adds every open allocation not on the receipt yet at all that is left of it
  const handleAddAll = () => {
    append(
      receivable.map((open) => ({
        allocationId: open.allocationId,
        uomQty: open.openQty,
        unitPrice: undefined,
        pricedByContent: false,
      })),
    );
    form.clearErrors('lines');
  };

  // The receipt as the API takes it: a price only for an allocation without one
  const toPayload = (data: DirectReceiptFormData): CreateDirectReceiptPayload => ({
    siteId,
    purchasingOrganizationId: data.purchasingOrganizationId,
    supplierId: data.supplierId,
    receivedDate: data.receivedDate,
    supplierDeliveryNoteNumber: data.supplierDeliveryNoteNumber || undefined,
    supplierDeliveryNoteDate: data.supplierDeliveryNoteDate || undefined,
    exchangeRates:
      data.exchangeRates.length > 0
        ? data.exchangeRates.map((rate) => ({ ...rate, rate: ratioOfRate(rate.rate) }))
        : undefined,
    lines: data.lines.map((line) => ({
      allocationId: line.allocationId,
      uomQty: line.uomQty,
      ...(openLinesById.get(line.allocationId)?.isPriced
        ? {}
        : { unitPrice: line.unitPrice, pricedByContent: line.pricedByContent }),
    })),
  });

  const renderEdit = useCallback(
    (index: number, close: () => void) => (
      <DirectReceiptLineDialog
        openLines={openLines}
        takenAllocationIds={takenAllocationIds}
        line={lines[index]}
        onSave={(line) => {
          update(index, line);
          close();
        }}
        onCancel={close}
      />
    ),
    [openLines, takenAllocationIds, lines, update],
  );

  const lineActions = (
    <div className="flex items-center gap-2">
      <Button
        type="button"
        size="sm"
        variant="outline"
        permission={permissions.receive}
        startAdornment={<ListChecks className="size-4" />}
        onClick={handleAddAll}
        disabled={receivable.length === 0}
        disabledTip={pickedSupplierId ? 'Nothing else is open to receive.' : 'Pick the supplier first.'}
      >
        Add All Open
      </Button>
      <Button
        shortcut="n"
        type="button"
        size="sm"
        variant="outline"
        permission={permissions.receive}
        startAdornment={<Plus className="size-4" />}
        onClick={lineDialog.open}
        disabled={!pickedSupplierId}
        disabledTip="Pick the supplier first."
      >
        Add Line
      </Button>
    </div>
  );

  return (
    <>
      <Form
        id={FORM_ID}
        form={form}
        mutation={createMutation}
        transformSubmit={toPayload}
        className="flex flex-col gap-6"
      >
        <FormSection title="Supplier">
          <PurchasingOrganizationSelector
            name="purchasingOrganizationId"
            selectFirst
            onOptionSelect={() => {
              form.resetField('supplierId');
              handleSupplierSelect(null);
            }}
          />
          <SupplierSelector
            key={purchasingOrganizationId}
            name="supplierId"
            mode={SupplierPickerModeValues.RECEIPT}
            purchasingOrganizationId={purchasingOrganizationId}
            onOptionSelect={handleSupplierSelect}
          />
          <DateTimePicker name="receivedDate" label="Received" />
        </FormSection>
        <FormSection title="Delivery Note">
          <TextField name="supplierDeliveryNoteNumber" label="Delivery Note No." />
          <DatePicker name="supplierDeliveryNoteDate" label="Delivery Note Date" clearable />
        </FormSection>
        {foreignCurrencies.length > 0 && (
          <FormSection title="Exchange Rates" description="One per currency the lines are priced in">
            {exchangeRates.map((rate, index) => (
              <TextField
                key={rate.currencyCode}
                name={`exchangeRates.${index}.rate`}
                label={`1 ${rate.currencyCode} in ${leCurrencyCode}`}
                type="number"
                positive
                nonZero
                placeholder="e.g. 83.25"
              />
            ))}
          </FormSection>
        )}
      </Form>

      <Card>
        <CardHeader>
          <CardTitle>Lines</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <DirectReceiptLinesTable
            lines={tableLines}
            isLoading={openLinesQuery.isLoading}
            permission={permissions.receive}
            renderEdit={renderEdit}
            onRemove={remove}
            toolbarAction={lineActions}
          />
          {linesError && (
            <Typography variant="caption" intent="error">
              {linesError}
            </Typography>
          )}
        </CardContent>
      </Card>

      <Dialog
        handle={lineDialog}
        icon={Truck}
        title="Add Line"
        description="An item that arrived, from the supplier's released allocations at this site."
        className="max-w-2xl"
        content={(close) => (
          <DirectReceiptLineDialog
            openLines={openLines}
            takenAllocationIds={takenAllocationIds}
            onSave={(line) => {
              append(line);
              form.clearErrors('lines');
              close();
            }}
            onCancel={close}
          />
        )}
      />
    </>
  );
};
