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
import { useForm } from 'react-hook-form';
import { IMPORT_COST_CATEGORY_LABELS } from '@/schemas/import-consignments';
import {
  type SupplierBilling,
  type SupplierBillingImportLineFormData,
  type SupplierBillingImportLinePayload,
  type SupplierBillingLine,
  supplierBillingImportLineSchema,
  supplierBillingLineLabel,
} from '@/schemas/supplier-billing';
import type { SupplierBillingBinding } from '../bindings';

const COST = 'cost:';
const DUTY = 'duty:';

interface SupplierBillingImportLineDialogProps {
  binding: SupplierBillingBinding;
  invoice: SupplierBilling;
  line?: SupplierBillingLine;
  onSuccess: () => void;
  onCancel: () => void;
}

// The cost or duty a line charges, as the picker names it
function importChargeOf(line: SupplierBillingLine): string {
  return line.customsDeclarationId ? `${DUTY}${line.customsDeclarationId}` : `${COST}${line.importConsignmentCostId}`;
}

// Adds a line charging a cost of an import or asking back the duty the supplier paid for us, or edits one. A cost moves
// the import's stock to what the invoice charges when it is posted; duty is on stock already
export const SupplierBillingImportLineDialog: React.FC<SupplierBillingImportLineDialogProps> = ({
  binding,
  invoice,
  line,
  onSuccess,
  onCancel,
}) => {
  const fmt = useFormatters();
  const { data: imports, isLoading } = binding.useInvoiceableImports(invoice);
  const form = useForm<SupplierBillingImportLineFormData>({
    resolver: zodResolver(supplierBillingImportLineSchema),
    defaultValues: line
      ? {
          importCharge: importChargeOf(line),
          unitPrice: line.unitPrice,
          discountAmount: line.discountAmount,
          taxAmount: line.taxAmount,
          description: line.description === null ? '' : line.description,
        }
      : { description: '' },
  });
  const addMutation = binding.useAddLine({ onSuccess });
  const updateMutation = binding.useUpdateLine({ onSuccess });

  const { options, amounts } = useMemo(() => {
    const found: SelectOption[] = line ? [{ value: importChargeOf(line), label: supplierBillingLineLabel(line) }] : [];
    const open = new Map<string, CurrencyValue>();
    if (line || !imports) return { options: found, amounts: open };
    for (const cost of imports.costs) {
      const value = `${COST}${cost.importConsignmentCostId}`;
      open.set(value, cost.amount);
      found.push({
        value,
        label: `${IMPORT_COST_CATEGORY_LABELS[cost.category]} · ${cost.consignmentNumber}`,
        description: [cost.description, `${fmt.currency(cost.amount).primary} agreed`].filter(Boolean).join(' · '),
      });
    }
    for (const duty of imports.duties) {
      const value = `${DUTY}${duty.customsDeclarationId}`;
      open.set(value, duty.openAmount);
      found.push({
        value,
        label: `Duty · ${duty.consignmentNumber}`,
        description: `${duty.declarationNumber} · ${fmt.currency(duty.openAmount).primary} left to ask back`,
      });
    }
    return { options: found, amounts: open };
  }, [imports, line, fmt]);

  // A picked cost or duty starts a new line at its amount when it is in the invoice's currency
  const handlePick = (option: SelectOption | null) => {
    const amount = option ? amounts.get(String(option.value)) : undefined;
    if (!amount || amount.currency !== invoice.currencyCode || form.getFieldState('unitPrice').isDirty) return;
    form.setValue('unitPrice', amount);
  };

  // The schema has already required the pick and the amount by the time the form submits
  const toPayload = (data: SupplierBillingImportLineFormData): SupplierBillingImportLinePayload => {
    const lineAmounts = {
      unitPrice: data.unitPrice as CurrencyValue,
      discountAmount: data.discountAmount?.value ? data.discountAmount : undefined,
      taxAmount: data.taxAmount?.value ? data.taxAmount : undefined,
      description: data.description.trim() || undefined,
    };
    return data.importCharge.startsWith(DUTY)
      ? {
          ...lineAmounts,
          lineType: 'DUTY_REIMBURSEMENT',
          customsDeclarationId: data.importCharge.slice(DUTY.length),
        }
      : { ...lineAmounts, lineType: 'IMPORT_COST', importConsignmentCostId: data.importCharge.slice(COST.length) };
  };

  const body = (
    <>
      <div className="flex flex-col gap-6">
        <FormSection title="Import" contentClassName="flex flex-col gap-4">
          <Select
            name="importCharge"
            label="Cost or Duty"
            placeholder={isLoading ? 'Loading import costs...' : 'Select what the invoice charges'}
            searchable
            options={options}
            onOptionSelect={handlePick}
            disabled={!!line}
            disabledTip="Remove this line and add another to charge something else"
          />
          <TextField name="description" label="Description" placeholder="e.g. Ocean freight, 1 x 20 ft" />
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
          {line ? 'Save Import Cost' : 'Add Import Cost'}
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
