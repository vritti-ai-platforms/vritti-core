import { Button } from '@vritti/quantum-ui/Button';
import { type CurrencyCode, isCurrencyCode } from '@vritti/quantum-ui/currency';
import { DatePicker } from '@vritti/quantum-ui/DatePicker';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { useWorkspaceCurrency, useWorkspaceTimeZone } from '@vritti/quantum-ui/hooks';
import type { SelectOption } from '@vritti/quantum-ui/Select';
import { TextArea } from '@vritti/quantum-ui/TextArea';
import { TextField } from '@vritti/quantum-ui/TextField';
import { isoTodayDate } from '@vritti/quantum-ui/timezone';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import {
  buildCreateSupplierBillingSchema,
  type CreateSupplierBillingFormData,
  type SupplierBilling,
} from '@/schemas/supplier-billing';
import { CurrencySelector } from '@/selectors/currency';
import { EnrolledSiteSelector } from '@/selectors/enrolled-site';
import type { SupplierBillingCreateBinding } from '../bindings';

interface CreateSupplierBillingDialogProps {
  binding: SupplierBillingCreateBinding;
  supplierId?: string;
  prefill?: { supplierId?: string; siteId?: string };
  onSuccess: (invoice: SupplierBilling) => void;
  onCancel: () => void;
}

// Records a draft invoice header from a supplier — fixed when the list belongs to one — in one of its currencies;
// across the legal entity's sites, at a site the supplier is enrolled at. Its lines are entered on the invoice
export const CreateSupplierBillingDialog: React.FC<CreateSupplierBillingDialogProps> = ({
  binding,
  supplierId,
  prefill,
  onSuccess,
  onCancel,
}) => {
  const { SupplierSelector } = binding;
  const leCurrencyCode = useWorkspaceCurrency();
  const schema = useMemo(
    () => buildCreateSupplierBillingSchema({ requiresSite: binding.spansSites, leCurrencyCode }),
    [binding.spansSites, leCurrencyCode],
  );
  const initialSupplierId = supplierId ?? prefill?.supplierId;
  const initialToday = isoTodayDate(useWorkspaceTimeZone(prefill?.siteId));
  const form = useForm<CreateSupplierBillingFormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      supplierId: initialSupplierId,
      siteId: prefill?.siteId,
      documentNumber: '',
      documentDate: initialToday,
      taxDate: initialToday,
      notes: '',
    },
  });
  const createMutation = binding.useCreateInvoice({ onSuccess });

  const [supplierCurrencies, setSupplierCurrencies] = useState<CurrencyCode[]>([]);
  const lastSupplierIdRef = useRef(initialSupplierId);
  const pickedSupplierId = useWatch({ control: form.control, name: 'supplierId' });
  const siteId = useWatch({ control: form.control, name: 'siteId' });
  const today = isoTodayDate(useWorkspaceTimeZone(siteId));
  const currencyCode = useWatch({ control: form.control, name: 'currencyCode' });
  const documentDate = useWatch({ control: form.control, name: 'documentDate' });
  const needsExchangeRate = !!currencyCode && currencyCode !== leCurrencyCode;

  // Today is the picked site's day; the dates follow it until edited
  useEffect(() => {
    if (form.getFieldState('documentDate').isDirty) return;
    form.resetField('documentDate', { defaultValue: today });
    if (!form.getFieldState('taxDate').isDirty) form.resetField('taxDate', { defaultValue: today });
  }, [today, form]);

  // The tax date follows the invoice date until it is picked
  useEffect(() => {
    if (documentDate && !form.getFieldState('taxDate').isDirty) form.setValue('taxDate', documentDate);
  }, [documentDate, form]);

  // The supplier offers its own currencies, starting from its default; picking another one clears the site, where the
  // new supplier may not be enrolled
  const handleSupplierSelect = (option: SelectOption | null) => {
    const codes = option?.additionals?.currencyCodes;
    const defaultCode = option?.additionals?.currencyCode;
    setSupplierCurrencies(Array.isArray(codes) ? codes.filter(isCurrencyCode) : []);
    const nextSupplierId = option ? String(option.value) : undefined;
    const changed = nextSupplierId !== lastSupplierIdRef.current;
    lastSupplierIdRef.current = nextSupplierId;
    if (changed) form.resetField('siteId');
    if (isCurrencyCode(defaultCode) && (changed || !form.getValues('currencyCode'))) {
      form.setValue('currencyCode', defaultCode, { shouldValidate: true });
    } else if (!option) {
      form.resetField('currencyCode');
    }
  };

  return (
    <Form
      form={form}
      mutation={createMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={(data) => ({
        supplierId: data.supplierId,
        siteId: data.siteId,
        documentNumber: data.documentNumber,
        documentDate: data.documentDate,
        taxDate: data.taxDate,
        currencyCode: data.currencyCode,
        exchangeRate: data.currencyCode === leCurrencyCode ? undefined : data.exchangeRate,
        notes: data.notes || null,
      })}
    >
      <FormSection
        title="Supplier"
        description={binding.spansSites ? 'The site must be one the supplier is enrolled at.' : undefined}
        contentClassName={binding.spansSites ? undefined : 'block'}
      >
        <SupplierSelector
          name="supplierId"
          onOptionSelect={handleSupplierSelect}
          disabled={!!supplierId}
          disabledTip="The invoice is from the supplier this list belongs to"
        />
        {binding.spansSites && <EnrolledSiteSelector name="siteId" supplierId={pickedSupplierId} />}
      </FormSection>

      <FormSection title="Invoice">
        <TextField name="documentNumber" label="Invoice Number" placeholder="As printed by the supplier" />
        <DatePicker name="documentDate" label="Invoice Date" />
        <DatePicker name="taxDate" label="Tax Date" description="Follows the invoice date until changed" />
      </FormSection>

      <FormSection
        title="Currency"
        description="One of the supplier's currencies; every receipt the invoice covers must be on an order in it."
      >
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
            description="A rate other than an order's puts a hold on the lines on it"
          />
        )}
      </FormSection>

      <FormSection title="Notes" contentClassName="block">
        <TextArea name="notes" label="Notes (optional)" placeholder="e.g. Received with the second delivery" />
      </FormSection>

      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Creating...">
          Create Invoice
        </Button>
      </DialogActions>
    </Form>
  );
};
