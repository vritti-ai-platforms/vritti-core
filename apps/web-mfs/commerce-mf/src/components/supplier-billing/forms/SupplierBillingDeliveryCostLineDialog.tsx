import { Button } from '@vritti/quantum-ui/Button';
import { CurrencyField } from '@vritti/quantum-ui/CurrencyField';
import type { CurrencyValue } from '@vritti/quantum-ui/currency';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { Select, type SelectOption } from '@vritti/quantum-ui/Select';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useMemo } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { DELIVERY_COST_CATEGORY_LABELS } from '@/schemas/delivery-costs';
import {
  buildSupplierBillingDeliveryCostLineSchema,
  type SupplierBilling,
  type SupplierBillingDeliveryCostLineFormData,
  type SupplierBillingDeliveryCostLinePayload,
  type SupplierBillingLine,
} from '@/schemas/supplier-billing';
import type { SupplierBillingBinding } from '../bindings';

interface SupplierBillingDeliveryCostLineDialogProps {
  binding: SupplierBillingBinding;
  invoice: SupplierBilling;
  line?: SupplierBillingLine;
  onSuccess: () => void;
  onCancel: () => void;
}

// Adds a line settling freight, insurance or customs a goods receipt took from its purchase order, or edits one.
// Posting marks what the receipt took as settled; only what the invoice charges above or below it changes the stock's
// value
export const SupplierBillingDeliveryCostLineDialog: React.FC<SupplierBillingDeliveryCostLineDialogProps> = ({
  binding,
  invoice,
  line,
  onSuccess,
  onCancel,
}) => {
  const fmt = useFormatters();
  const { data: costs = [], isLoading } = binding.useInvoiceableDeliveryCosts(invoice);
  const costsById = useMemo(() => new Map(costs.map((cost) => [cost.deliveryCostReceiptId, cost])), [costs]);
  // What is left to settle of the cost the line already settles counts the line's own quantity back in
  const openQuantityOf = (receiptId: string) => {
    const cost = costsById.get(receiptId);
    if (!cost) return undefined;
    const own = line && line.deliveryCostReceiptId === receiptId && line.invoicedPrimaryQty !== null;
    return invoice.status === 'POSTED' && own ? cost.openQuantity + Number(line.invoicedPrimaryQty) : cost.openQuantity;
  };
  const form = useForm<SupplierBillingDeliveryCostLineFormData>({
    resolver: zodResolver(buildSupplierBillingDeliveryCostLineSchema(openQuantityOf)),
    defaultValues: line
      ? {
          ...(line.deliveryCostReceiptId ? { deliveryCostReceiptId: line.deliveryCostReceiptId } : {}),
          ...(line.invoicedPrimaryQty === null ? {} : { invoicedQty: line.invoicedPrimaryQty }),
          unitPrice: line.unitPrice,
          discountAmount: line.discountAmount,
          taxAmount: line.taxAmount,
          description: line.description === null ? '' : line.description,
        }
      : { description: '' },
  });
  const addMutation = binding.useAddLine({ onSuccess });
  const updateMutation = binding.useUpdateLine({ onSuccess });
  const receiptId = useWatch({ control: form.control, name: 'deliveryCostReceiptId' });
  const picked = receiptId ? costsById.get(receiptId) : undefined;

  const options = useMemo<SelectOption[]>(
    () =>
      costs.map((cost) => ({
        value: cost.deliveryCostReceiptId,
        label: `${DELIVERY_COST_CATEGORY_LABELS[cost.category]} · ${cost.inventoryItemName}`,
        description: [
          cost.grNumber,
          cost.poNumber,
          `${fmt.currency(cost.openValue).primary} owed for ${fmt.number(cost.openQuantity).primary} ${cost.primaryUomSymbol}`,
        ].join(' · '),
      })),
    [costs, fmt],
  );

  // A picked cost starts a new line at everything still owed of it; the amount only when the order is in the invoice's
  // currency
  const handleCostSelect = (option: SelectOption | null) => {
    const cost = option ? costsById.get(String(option.value)) : undefined;
    if (!cost || line) return;
    if (!form.getFieldState('invoicedQty').isDirty) form.setValue('invoicedQty', cost.openQuantity);
    if (cost.openValue.currency === invoice.currencyCode && !form.getFieldState('unitPrice').isDirty) {
      form.setValue('unitPrice', cost.openValue);
    }
  };

  // The schema has already required the cost and the amount by the time the form submits
  const toPayload = (data: SupplierBillingDeliveryCostLineFormData): SupplierBillingDeliveryCostLinePayload => ({
    lineType: 'DELIVERY_COST',
    deliveryCostReceiptId: data.deliveryCostReceiptId,
    invoicedQty: data.invoicedQty,
    unitPrice: data.unitPrice as CurrencyValue,
    discountAmount: data.discountAmount?.value ? data.discountAmount : undefined,
    taxAmount: data.taxAmount?.value ? data.taxAmount : undefined,
    description: data.description.trim() || undefined,
  });

  const unit = picked ? ` (${picked.primaryUomSymbol})` : '';
  const body = (
    <>
      <div className="flex flex-col gap-6">
        <FormSection title="Delivery Cost" contentClassName="flex flex-col gap-4">
          <Select
            name="deliveryCostReceiptId"
            label="Delivery Cost"
            placeholder={isLoading ? 'Loading delivery costs...' : 'Select a received delivery cost'}
            searchable
            options={options}
            onOptionSelect={handleCostSelect}
            disabled={!!line}
            disabledTip="Remove this line and add another to settle a different cost"
          />
          <TextField name="invoicedQty" label={`Quantity Settled${unit}`} type="number" decimals={3} positive />
          <TextField name="description" label="Description" placeholder="e.g. Carrier invoice 1182" />
        </FormSection>

        <FormSection title="Amounts">
          <CurrencyField name="unitPrice" label="Amount" currencyCode={invoice.currencyCode} />
          <CurrencyField name="discountAmount" label="Discount" currencyCode={invoice.currencyCode} />
          <CurrencyField name="taxAmount" label="Tax" currencyCode={invoice.currencyCode} />
        </FormSection>
      </div>
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          {line ? 'Save Delivery Cost' : 'Add Delivery Cost'}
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
