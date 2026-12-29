import { Button } from '@vritti/quantum-ui/Button';
import { useContextState } from '@vritti/quantum-ui/ContextBar';
import type { CurrencyCode } from '@vritti/quantum-ui/currency';
import { DatePicker } from '@vritti/quantum-ui/Date';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { useWorkspaceCurrency, useWorkspaceTimeZone } from '@vritti/quantum-ui/hooks';
import { CurrencySelector } from '@vritti/quantum-ui/selects/currency';
import { TextArea } from '@vritti/quantum-ui/TextArea';
import { TextField } from '@vritti/quantum-ui/TextField';
import { isoTodayDate, workspaceTimeZone } from '@vritti/quantum-ui/timezone';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useEffect, useMemo } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { ExchangeRateUsageValues, useProposedExchangeRate } from '@/hooks/shared/useProposedExchangeRate';
import {
  buildCreateSupplierBillingSchema,
  type CreateSupplierBillingFormData,
  type SupplierBilling,
} from '@/schemas/supplier-billing';
import { currenciesDefaultFirst, SupplierPickerModeValues } from '@/schemas/suppliers';
import { PurchasingOrganizationSelector } from '@/selectors/purchasing-organization';
import { SiteSelector } from '@/selectors/site';
import type { SupplierPickerOption } from '@/selectors/supplier';
import { ratioOfRate } from '@/utils/exchangeRatio';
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
  const purchasingOrganizationId = useWatch({ control: form.control, name: 'purchasingOrganizationId' });
  const createMutation = binding.useCreateInvoice({ onSuccess });

  // The supplier picked, whose currencies the invoice can be in, its default first
  const supplierPicker = useContextState<SupplierPickerOption>({});
  const supplierCurrencies: CurrencyCode[] = supplierPicker.selectedOption
    ? currenciesDefaultFirst(supplierPicker.selectedOption.additionals)
    : [];
  const currencyCode = useWatch({ control: form.control, name: 'currencyCode' });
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

  // Today is the site's day: the dates follow it until edited
  const followSiteToday = (siteId: string | null | undefined) => {
    if (form.getFieldState('documentDate').isDirty) return;
    const siteToday = isoTodayDate(workspaceTimeZone(siteId));
    form.resetField('documentDate', { defaultValue: siteToday });
    if (!form.getFieldState('taxDate').isDirty) form.resetField('taxDate', { defaultValue: siteToday });
  };

  // The tax date follows the invoice date until it is picked
  const followDocumentDate = (date: string | null) => {
    if (date && !form.getFieldState('taxDate').isDirty) form.setValue('taxDate', date);
  };

  // A newly picked supplier sets the currency to its default and clears the site, where it may not be enrolled; the
  // supplier the dialog opens with (reported as it loads, before the field holds anything else) keeps both
  const handleSupplierSelect = (option: SupplierPickerOption | null) => {
    const changed = (option?.value ?? undefined) !== form.getValues('supplierId');
    if (changed) {
      form.resetField('siteId');
      followSiteToday(undefined);
    }
    if (option && (changed || !form.getValues('currencyCode'))) {
      form.setValue('currencyCode', option.additionals.currencyCode, { shouldValidate: true });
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
        purchasingOrganizationId: data.purchasingOrganizationId,
        supplierId: data.supplierId,
        siteId: data.siteId,
        documentNumber: data.documentNumber,
        documentDate: data.documentDate,
        taxDate: data.taxDate,
        currencyCode: data.currencyCode,
        exchangeRate:
          data.currencyCode === leCurrencyCode || data.exchangeRate === undefined
            ? undefined
            : ratioOfRate(data.exchangeRate),
        notes: data.notes || null,
      })}
    >
      <FormSection
        title="Supplier"
        description={binding.spansSites ? 'The site must be one the supplier is enrolled at.' : undefined}
        contentClassName={binding.spansSites ? undefined : 'block'}
      >
        <PurchasingOrganizationSelector
          name="purchasingOrganizationId"
          selectFirst
          onOptionSelect={() => {
            if (!supplierId) form.resetField('supplierId');
          }}
        />
        <SupplierSelector
          key={purchasingOrganizationId}
          name="supplierId"
          mode={SupplierPickerModeValues.INVOICE}
          purchasingOrganizationId={purchasingOrganizationId}
          context={supplierPicker}
          onOptionSelect={handleSupplierSelect}
          disabled={!!supplierId}
          disabledTip="The invoice is from the supplier this list belongs to"
        />
        {binding.spansSites && (
          <SiteSelector name="siteId" onChange={() => followSiteToday(form.getValues('siteId'))} />
        )}
      </FormSection>

      <FormSection title="Invoice">
        <TextField name="documentNumber" label="Invoice Number" placeholder="As printed by the supplier" />
        <DatePicker name="documentDate" label="Invoice Date" onChange={followDocumentDate} />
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
        <TextArea name="notes" label="Notes" placeholder="e.g. Received with the second delivery" />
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
