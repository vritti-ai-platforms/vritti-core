import { Button } from '@vritti/quantum-ui/Button';
import { CurrencyField } from '@vritti/quantum-ui/CurrencyField';
import type { CurrencyCode } from '@vritti/quantum-ui/currency';
import { DatePicker } from '@vritti/quantum-ui/Date';
import { DetailField, DetailSection } from '@vritti/quantum-ui/DetailField';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { useFormatters, useWorkspaceCurrency } from '@vritti/quantum-ui/hooks';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import { Select, type SelectOption } from '@vritti/quantum-ui/Select';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useMemo, useRef } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { batchSizeFields } from '@/components/inventory-items/batchSizeFields';
import { useBatchUnit } from '@/components/inventory-items/useBatchUnit';
import { useItemUnits } from '@/components/inventory-items/useItemUnits';
import { pricedByContentField } from '@/components/prices/pricedByContentField';
import { UnitPriceText } from '@/components/prices/UnitPriceText';
import { type BatchUnit, contentOfQuantity } from '@/schemas/batch-size';
import {
  buildReceiveWithInvoiceLineSchema,
  type ReceiveWithInvoiceLineFormData,
  type ReceiveWithInvoiceLineFormValues,
  type ReceiveWithInvoiceOpenLine,
  receiveWithInvoiceSourceId,
  receiveWithInvoiceSourceLabel,
} from '@/schemas/receive-with-invoices';
import { LocationSelector } from '@/selectors/location';
import type { ReceivingBinding } from '../bindings';

interface ReceiveWithInvoiceLineDialogProps {
  binding: ReceivingBinding;
  openLines: ReceiveWithInvoiceOpenLine[];
  currencyCode: CurrencyCode;
  siteId?: string;
  line?: ReceiveWithInvoiceLineFormValues;
  onSave: (line: ReceiveWithInvoiceLineFormData) => void;
  onCancel: () => void;
}

// One line of the invoice: the open allocation or order line it receives, how much (and how much free) in its unit, its
// unit price, discount and tax in the invoice currency, the batch it arrives in when the item is batch-tracked, and
// where it is put when not at the invoice's default location
export const ReceiveWithInvoiceLineDialog: React.FC<ReceiveWithInvoiceLineDialogProps> = ({
  binding,
  openLines,
  currencyCode,
  siteId,
  line,
  onSave,
  onCancel,
}) => {
  const fmt = useFormatters();
  const leCurrencyCode = useWorkspaceCurrency();
  const canSetMrp = usePermission(binding.mrpEditPermission).available;
  const openLinesById = useMemo(
    () => new Map(openLines.map((open) => [receiveWithInvoiceSourceId(open), open])),
    [openLines],
  );
  // The picked item's unit whose size varies by batch, known only once its units load
  const batchUnitRef = useRef<BatchUnit | null | undefined>(undefined);
  const schema = useMemo(
    () =>
      buildReceiveWithInvoiceLineSchema({
        findOpenLine: (id) => openLinesById.get(id),
        findBatchUnit: () => batchUnitRef.current,
        mrpRequired: canSetMrp,
      }),
    [openLinesById, canSetMrp],
  );
  const form = useForm<ReceiveWithInvoiceLineFormValues, unknown, ReceiveWithInvoiceLineFormData>({
    resolver: zodResolver(schema),
    defaultValues: line ?? { freeQty: 0, lotNumber: '', pricedByContent: false },
  });
  const sourceId = useWatch({ control: form.control, name: 'sourceId' });
  const picked = sourceId ? openLinesById.get(sourceId) : undefined;
  const pricedByContent = useWatch({ control: form.control, name: 'pricedByContent' });
  const batchUnit = useBatchUnit(picked?.inventoryItemId);
  batchUnitRef.current = batchUnit;
  const { unitById } = useItemUnits(picked?.inventoryItemId);

  const options = useMemo<SelectOption[]>(
    () =>
      openLines.map((open) => ({
        value: receiveWithInvoiceSourceId(open),
        label: open.inventoryItemName,
        disabled: open.orderBlockedReason !== null,
        description:
          open.orderBlockedReason !== null
            ? `Purchasing blocked at this site: ${open.orderBlockedReason}`
            : [
                receiveWithInvoiceSourceLabel(open),
                `${fmt.number(open.openQty).primary} ${open.uomSymbol} left to receive`,
              ].join(' · '),
      })),
    [openLines, fmt],
  );

  // A newly picked open line starts at all that is left of it, at its sourced unit price when that is in the invoice
  // currency
  const handleSourceSelect = (option: SelectOption | null) => {
    const open = option ? openLinesById.get(String(option.value)) : undefined;
    if (!open || line) return;
    if (!form.getFieldState('quantity').isDirty) form.setValue('quantity', open.openQty);
    form.resetField('size');
    form.setValue('pricedByContent', open.contentPrice !== null);
    if (open.isPriced && open.unitPrice.currency === currencyCode && !form.getFieldState('unitPrice').isDirty) {
      form.setValue('unitPrice', open.contentPrice ? open.contentPrice.unitPrice : open.unitPrice);
    }
  };

  // How much of what the goods hold the line has, for a price of it
  const contentOf = (data: ReceiveWithInvoiceLineFormData): number | undefined => {
    const itemUnit = unitById(picked?.uomId);
    if (!data.pricedByContent || !data.size || !batchUnit || !itemUnit) return undefined;
    return contentOfQuantity(data.quantity, itemUnit, data.size, batchUnit.decimals);
  };

  const unit = picked ? ` (${picked.uomSymbol})` : '';

  return (
    <Form
      form={form}
      onSubmit={(data) => {
        const open = openLinesById.get(data.sourceId);
        if (!open) return onSave(data);
        onSave({
          ...data,
          size: batchUnit ? data.size : undefined,
          contentQty: contentOf(data),
          contentUomSymbol: data.pricedByContent ? batchUnit?.symbol : undefined,
          allocationId: open.allocationId ?? undefined,
          purchaseOrderItemId: open.allocationId === null ? open.purchaseOrderItemId : undefined,
        });
      }}
      onCancel={onCancel}
    >
      <FormSection title="Item" contentClassName="block">
        <Select
          name="sourceId"
          label="Item"
          placeholder="Select what the invoice brings"
          searchable
          options={options}
          onOptionSelect={handleSourceSelect}
          description="The supplier's released allocations bought without an order and confirmed order lines at this site that are received with the invoice"
        />
      </FormSection>

      {picked && (
        <DetailSection wrap>
          {picked.allocationId === null ? (
            <DetailField className="px-4 py-2" label="Purchase Order" type="string" mono value={picked.poNumber} />
          ) : (
            <DetailField className="px-4 py-2" label="Purchase" type="string" mono value={picked.purchaseNumber} />
          )}
          <DetailField
            className="px-4 py-2"
            label="Ordering"
            type="string"
            value={picked.receivedWithoutOrder ? 'Without an order' : 'Ordered first'}
          />
          <DetailField className="px-4 py-2" label={`Ordered${unit}`} type="number" value={picked.orderedQty} />
          <DetailField className="px-4 py-2" label={`Received${unit}`} type="number" value={picked.receivedQty} />
          <DetailField className="px-4 py-2" label={`Left to Receive${unit}`} type="number" value={picked.openQty} />
          {picked.isPriced && (
            <DetailField
              className="px-4 py-2"
              label="Sourced Unit Price"
              type="string"
              value={<UnitPriceText unitPrice={picked.unitPrice} contentPrice={picked.contentPrice} />}
            />
          )}
        </DetailSection>
      )}

      <FormSection title="Quantity" description="In the allocation's unit; free goods come on top of what is invoiced">
        <TextField
          name="quantity"
          label={`Quantity${unit}`}
          type="number"
          decimals={3}
          positive
          nonZero
          placeholder="e.g. 20"
        />
        <TextField name="freeQty" label={`Free${unit}`} type="number" decimals={3} positive placeholder="e.g. 2" />
      </FormSection>

      <FormSection title="Amounts">
        {picked && !picked.isPriced && pricedByContentField(batchUnit)}
        <CurrencyField
          name="unitPrice"
          label={pricedByContent && batchUnit ? `Price per ${batchUnit.symbol}` : 'Unit Price'}
          currencyCode={currencyCode}
        />
        <CurrencyField name="discountAmount" label="Discount" currencyCode={currencyCode} />
        <CurrencyField name="taxAmount" label="Tax" currencyCode={currencyCode} />
      </FormSection>

      {picked?.isLotTracked && (
        <FormSection title="Batch" description="As printed on the pack; MRP per primary unit">
          <TextField name="lotNumber" label="Batch" placeholder="e.g. B2611A" />
          <DatePicker name="expiryDate" label="Expiry" />
          <DatePicker name="manufacturingDate" label="Manufactured" clearable />
          <CurrencyField
            name="mrp"
            label={`MRP per ${picked.primaryUomSymbol}`}
            currencyCode={leCurrencyCode}
            permission={binding.mrpEditPermission}
          />
          {batchSizeFields(batchUnit)}
        </FormSection>
      )}

      <FormSection title="Location" contentClassName="block">
        <LocationSelector
          name="locationId"
          label="Location"
          clearable
          siteId={binding.spansSites ? siteId : undefined}
          description="Otherwise the invoice's default location"
        />
      </FormSection>

      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" disabled={!!picked && batchUnit === undefined}>
          {line ? 'Save Line' : 'Add Line'}
        </Button>
      </DialogActions>
    </Form>
  );
};
