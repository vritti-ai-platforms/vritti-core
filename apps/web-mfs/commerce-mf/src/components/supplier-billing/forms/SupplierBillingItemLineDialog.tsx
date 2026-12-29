import { Alert } from '@vritti/quantum-ui/Alert';
import { Button } from '@vritti/quantum-ui/Button';
import { CurrencyField } from '@vritti/quantum-ui/CurrencyField';
import type { CurrencyValue } from '@vritti/quantum-ui/currency';
import { DetailField, DetailSection } from '@vritti/quantum-ui/DetailField';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import Decimal from '@vritti/quantum-ui/decimal';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { Select, type SelectOption } from '@vritti/quantum-ui/Select';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useEffect, useMemo, useRef } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { UnitPriceText } from '@/components/prices/UnitPriceText';
import {
  awaitingOrderLineKey,
  buildSupplierBillingItemLineSchema,
  invoiceableGoodsReceiptKey,
  type SupplierBilling,
  type SupplierBillingItemLineFormData,
  type SupplierBillingItemLinePayload,
  type SupplierBillingLine,
  supplierBillingLineLabel,
} from '@/schemas/supplier-billing';
import type { SupplierBillingBinding } from '../bindings';
import { invoiceLineMrp } from '../lineMrp';

interface SupplierBillingItemLineDialogProps {
  binding: SupplierBillingBinding;
  invoice: SupplierBilling;
  line?: SupplierBillingLine;
  onSuccess: () => void;
  onCancel: () => void;
}

// Invoices a received batch — one of the supplier's posted receipt lots at the invoice's site with quantity left to
// invoice — or an order line whose goods are still to come, or edits what a line covers: quantities in the order line's
// unit and amounts in the invoice currency, as printed. What is billed beyond what came goes on a line of its own
export const SupplierBillingItemLineDialog: React.FC<SupplierBillingItemLineDialogProps> = ({
  binding,
  invoice,
  line,
  onSuccess,
  onCancel,
}) => {
  const fmt = useFormatters();
  const { data: receipts = [], isLoading } = binding.useInvoiceableGoodsReceipts(
    invoice,
    line ? { excludeLineId: line.id } : {},
  );
  const { data: orderLines = [], isLoading: areOrderLinesLoading } = binding.useInvoiceableOrderLines(invoice);
  const receiptsByKey = useMemo(
    () => new Map(receipts.map((receipt) => [invoiceableGoodsReceiptKey(receipt) ?? '', receipt])),
    [receipts],
  );
  const receiptsRef = useRef(receiptsByKey);
  useEffect(() => {
    receiptsRef.current = receiptsByKey;
  }, [receiptsByKey]);
  const schema = useMemo(() => buildSupplierBillingItemLineSchema((key) => receiptsRef.current.get(key)), []);

  const form = useForm<SupplierBillingItemLineFormData>({
    resolver: zodResolver(schema),
    defaultValues: line
      ? {
          receiptKey:
            line.isAwaitingGoods && line.purchaseOrderItemId
              ? awaitingOrderLineKey(line.purchaseOrderItemId)
              : invoiceableGoodsReceiptKey(line),
          purchaseOrderItemId: line.purchaseOrderItemId ?? undefined,
          goodsReceiptItemId: line.goodsReceiptItemId,
          goodsReceiptLotId: line.goodsReceiptLotId,
          invoicedQty: line.invoicedQty ?? undefined,
          freeQty: line.freeQty ?? 0,
          unitPrice: line.contentPrice ? line.contentPrice.unitPrice : line.unitPrice,
          discountAmount: line.discountAmount,
          taxAmount: line.taxAmount,
          description: line.description ?? '',
        }
      : { freeQty: 0, description: '' },
  });
  const addMutation = binding.useAddLine({ onSuccess });
  const updateMutation = binding.useUpdateLine({ onSuccess });
  const receiptKey = useWatch({ control: form.control, name: 'receiptKey' });
  const picked = receiptKey ? receiptsByKey.get(receiptKey) : undefined;

  const orderLinesByKey = useMemo(
    () => new Map(orderLines.map((orderLine) => [awaitingOrderLineKey(orderLine.purchaseOrderItemId), orderLine])),
    [orderLines],
  );
  const pickedOrderLine = receiptKey ? orderLinesByKey.get(receiptKey) : undefined;
  const invoicedQty = useWatch({ control: form.control, name: 'invoicedQty' });
  const freeQty = useWatch({ control: form.control, name: 'freeQty' });
  // What is billed of the picked batch beyond what came of it
  const notReceivedQty = picked
    ? Decimal.max(0, new Decimal(Number(invoicedQty) || 0).plus(Number(freeQty) || 0).minus(picked.openQty)).toNumber()
    : 0;

  const options = useMemo<SelectOption[]>(
    () => [
      ...receipts.map((receipt) => ({
        value: invoiceableGoodsReceiptKey(receipt) ?? '',
        label: receipt.inventoryItemName,
        description: [
          receipt.grNumber,
          receipt.poNumber,
          receipt.lotNumber ? `Batch ${receipt.lotNumber}` : null,
          `${fmt.number(receipt.openQty).primary} ${receipt.uomSymbol} to invoice`,
        ]
          .filter(Boolean)
          .join(' · '),
      })),
      ...orderLines.map((orderLine) => ({
        value: awaitingOrderLineKey(orderLine.purchaseOrderItemId),
        label: orderLine.inventoryItemName,
        description: `Not received yet · ${orderLine.poNumber} · ${fmt.number(orderLine.openQty).primary} ${orderLine.uomSymbol} to invoice`,
      })),
      // A line already waiting stays pickable though its order line may not be billed before its goods
      ...(line?.isAwaitingGoods &&
      line.purchaseOrderItemId &&
      !orderLinesByKey.has(awaitingOrderLineKey(line.purchaseOrderItemId))
        ? [
            {
              value: awaitingOrderLineKey(line.purchaseOrderItemId),
              label: supplierBillingLineLabel(line),
              description: `Not received yet · ${line.poNumber}`,
            },
          ]
        : []),
    ],
    [receipts, orderLines, orderLinesByKey, line, fmt],
  );

  // A picked batch fills the order line, receipt item and lot it stands for, and an order line only itself; a new line
  // starts at the order price for all that is left to invoice of it
  const handleReceiptSelect = (option: SelectOption | null) => {
    const key = option ? String(option.value) : undefined;
    const receipt = key ? receiptsByKey.get(key) : undefined;
    const orderLine = key ? orderLinesByKey.get(key) : undefined;
    if (orderLine) {
      form.setValue('purchaseOrderItemId', orderLine.purchaseOrderItemId);
      form.setValue('goodsReceiptItemId', null);
      form.setValue('goodsReceiptLotId', null);
      if (line) return;
      if (!form.getFieldState('unitPrice').isDirty) form.setValue('unitPrice', orderLine.poUnitPrice);
      if (!form.getFieldState('invoicedQty').isDirty) form.setValue('invoicedQty', orderLine.openQty);
      return;
    }
    if (!receipt) {
      form.resetField('purchaseOrderItemId');
      form.resetField('goodsReceiptItemId');
      form.resetField('goodsReceiptLotId');
      return;
    }
    form.setValue('purchaseOrderItemId', receipt.purchaseOrderItemId);
    form.setValue('goodsReceiptItemId', receipt.goodsReceiptItemId);
    form.setValue('goodsReceiptLotId', receipt.goodsReceiptLotId);
    if (line) return;
    if (!form.getFieldState('unitPrice').isDirty) {
      form.setValue('unitPrice', receipt.contentPrice ? receipt.contentPrice.unitPrice : receipt.poUnitPrice);
    }
    if (!form.getFieldState('invoicedQty').isDirty) form.setValue('invoicedQty', receipt.openQty);
  };

  // The schema has already required the batch's ids and the unit price by the time the form submits
  const toPayload = (data: SupplierBillingItemLineFormData): SupplierBillingItemLinePayload => ({
    lineType: 'ITEM',
    purchaseOrderItemId: data.purchaseOrderItemId,
    goodsReceiptItemId: data.goodsReceiptItemId ?? null,
    goodsReceiptLotId: data.goodsReceiptLotId ?? null,
    invoicedQty: data.invoicedQty,
    freeQty: data.freeQty,
    // A batch ordered at a price of its content is invoiced by its content too
    pricedByContent: !!receiptsByKey.get(data.receiptKey)?.contentPrice,
    unitPrice: data.unitPrice as CurrencyValue,
    discountAmount: data.discountAmount?.value ? data.discountAmount : undefined,
    taxAmount: data.taxAmount?.value ? data.taxAmount : undefined,
    description: data.description.trim() || undefined,
  });

  const uomSymbol = picked ? picked.uomSymbol : pickedOrderLine ? pickedOrderLine.uomSymbol : line?.uomSymbol;
  const unit = uomSymbol ? ` (${uomSymbol})` : '';
  const body = (
    <>
      <div className="flex flex-col gap-6">
        <FormSection title="What Is Billed" contentClassName="block">
          <Select
            name="receiptKey"
            label="Received Batch or Order Line"
            placeholder={isLoading || areOrderLinesLoading ? 'Loading...' : 'Select what is billed'}
            searchable
            options={options}
            onOptionSelect={handleReceiptSelect}
            description="What was received, and order lines the supplier may bill before the goods come"
          />
        </FormSection>

        {picked && (
          <DetailSection wrap>
            <DetailField className="px-4 py-2" label="Receipt" type="string" mono value={picked.grNumber} />
            <DetailField className="px-4 py-2" label="Received" type="date" value={picked.receivedDate} />
            <DetailField className="px-4 py-2" label="Purchase Order" type="string" mono value={picked.poNumber} />
            <DetailField className="px-4 py-2" label="Batch" type="string" mono value={picked.lotNumber} />
            <DetailField className="px-4 py-2" label="Expiry" type="date" value={picked.expiryDate} />
            <DetailField className="px-4 py-2" label="MRP" type="currency" value={invoiceLineMrp(picked)} />
            <DetailField
              className="px-4 py-2"
              label="Order Price"
              type="string"
              value={<UnitPriceText unitPrice={picked.poUnitPrice} contentPrice={picked.contentPrice} />}
            />
            <DetailField className="px-4 py-2" label={`Left to Invoice${unit}`} type="number" value={picked.openQty} />
            {picked.primaryUomSymbol !== picked.uomSymbol && (
              <DetailField
                className="px-4 py-2"
                label="Left to Invoice (Item Units)"
                type="string"
                value={fmt.quantity(picked.display.openPrimaryQty).primary}
              />
            )}
          </DetailSection>
        )}

        <FormSection title="Quantity" description="As printed on the invoice, even when it is more than what came">
          <TextField
            name="invoicedQty"
            label={`Invoiced Qty${unit}`}
            type="number"
            decimals={3}
            positive
            nonZero
            placeholder="e.g. 20"
          />
          <TextField
            name="freeQty"
            label={`Free Qty${unit}`}
            type="number"
            decimals={3}
            positive
            placeholder="e.g. 2"
          />
        </FormSection>

        {notReceivedQty > 0 && !picked?.contentPrice && (
          <Alert
            variant="warning"
            title={`${fmt.number(notReceivedQty).primary} ${picked?.uomSymbol} more than received`}
            description="It goes on a line of its own, marked Not received yet, and holds payment. On that line, reduce the invoice to what was received or wait for the goods."
          />
        )}

        <FormSection title="Amounts">
          <CurrencyField
            name="unitPrice"
            label={picked?.contentPrice ? `Price per ${picked.contentPrice.uomSymbol}` : 'Unit Price'}
            currencyCode={invoice.currencyCode}
          />
          <CurrencyField name="discountAmount" label="Discount" currencyCode={invoice.currencyCode} />
          <CurrencyField name="taxAmount" label="Tax" currencyCode={invoice.currencyCode} />
          <TextField name="description" label="Description" placeholder="As printed on the invoice" />
        </FormSection>
      </div>
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          {line ? 'Save Line' : 'Add Line'}
        </Button>
      </DialogActions>
    </>
  );

  return line ? (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ invoice, lineId: line.id, data: toPayload(data) })}
    >
      {body}
    </Form>
  ) : (
    <Form
      form={form}
      mutation={addMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={(data) => ({ invoice, data: toPayload(data) })}
    >
      {body}
    </Form>
  );
};
