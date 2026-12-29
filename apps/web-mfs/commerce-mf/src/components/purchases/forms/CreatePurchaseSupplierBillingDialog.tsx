import { Button } from '@vritti/quantum-ui/Button';
import { useContextState } from '@vritti/quantum-ui/ContextBar';
import type { CurrencyCode } from '@vritti/quantum-ui/currency';
import { DatePicker } from '@vritti/quantum-ui/Date';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { useWorkspaceCurrency, useWorkspaceTimeZone } from '@vritti/quantum-ui/hooks';
import { CurrencySelector } from '@vritti/quantum-ui/selects/currency';
import { TextField } from '@vritti/quantum-ui/TextField';
import { isoTodayDate } from '@vritti/quantum-ui/timezone';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useEffect, useMemo } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import type { SupplierBillingLink } from '@/components/supplier-billing/types';
import { ExchangeRateUsageValues, useProposedExchangeRate } from '@/hooks/shared/useProposedExchangeRate';
import { buildPurchaseSupplierBillingSchema, type PurchaseSupplierBillingFormData } from '@/schemas/purchases';
import { currenciesDefaultFirst, SupplierPickerModeValues } from '@/schemas/suppliers';
import { PurchasingOrganizationSelector } from '@/selectors/purchasing-organization';
import type { SupplierPickerOption } from '@/selectors/supplier';
import { ratioOfRate } from '@/utils/exchangeRatio';
import type { ReceivingBinding } from '../bindings';

interface CreatePurchaseSupplierBillingDialogProps {
  binding: ReceivingBinding;
  // The site invoiced at, where the session has none
  siteId?: string;
  // The supplier being invoiced, when known; picked in the dialog otherwise
  supplier?: { supplierId: string; supplierName: string };
  // Only POs ordering for these purchases are invoiced; every PO of the supplier at the site otherwise
  purchaseIds?: string[];
  onSuccess: (invoice: SupplierBillingLink) => void;
  onCancel: () => void;
}

// Drafts the supplier's invoice with a line for every posted receipt still to invoice — at the order price, for
// the quantity accepted — so it only needs checking against the paper invoice and posting in the supplier's invoices
export const CreatePurchaseSupplierBillingDialog: React.FC<CreatePurchaseSupplierBillingDialogProps> = ({
  binding,
  siteId,
  supplier,
  purchaseIds,
  onSuccess,
  onCancel,
}) => {
  const { SupplierSelector } = binding;
  const leCurrencyCode = useWorkspaceCurrency();
  const schema = useMemo(() => buildPurchaseSupplierBillingSchema({ leCurrencyCode }), [leCurrencyCode]);
  const today = isoTodayDate(useWorkspaceTimeZone(siteId));
  const form = useForm<PurchaseSupplierBillingFormData>({
    resolver: zodResolver(schema),
    defaultValues: { supplierId: supplier?.supplierId, documentNumber: '', documentDate: today, taxDate: today },
  });
  // The supplier picked: its name for the link the dialog hands back, its currencies (default first) for the invoice
  const supplierPicker = useContextState<SupplierPickerOption>({});
  const supplierCurrencies: CurrencyCode[] = supplierPicker.selectedOption
    ? currenciesDefaultFirst(supplierPicker.selectedOption.additionals)
    : [];
  const purchasingOrganizationId = useWatch({ control: form.control, name: 'purchasingOrganizationId' });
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
  const createMutation = binding.useCreateSupplierBilling({
    onSuccess: (response, variables) =>
      onSuccess({
        id: response.data.supplierBillingId,
        documentNumber: variables.documentNumber,
        supplierId: variables.supplierId,
        supplierName: supplierPicker.selectedOption?.label ?? supplier?.supplierName ?? '',
      }),
  });

  // The tax date follows the invoice date until it is picked
  const followDocumentDate = (date: string | null) => {
    if (date && !form.getFieldState('taxDate').isDirty) form.setValue('taxDate', date);
  };

  // The supplier sets the currency to its default
  const handleSupplierSelect = (option: SupplierPickerOption | null) => {
    if (option) form.setValue('currencyCode', option.additionals.currencyCode, { shouldValidate: true });
    else form.resetField('currencyCode');
  };

  return (
    <Form
      form={form}
      mutation={createMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({
        siteId,
        purchasingOrganizationId: data.purchasingOrganizationId,
        supplierId: data.supplierId,
        documentNumber: data.documentNumber,
        documentDate: data.documentDate,
        taxDate: data.taxDate,
        currencyCode: data.currencyCode,
        exchangeRate: needsExchangeRate && data.exchangeRate !== undefined ? ratioOfRate(data.exchangeRate) : undefined,
        purchaseIds,
      })}
    >
      <FormSection title="Supplier" contentClassName="block">
        <PurchasingOrganizationSelector
          name="purchasingOrganizationId"
          selectFirst
          onOptionSelect={() => {
            if (!supplier) form.resetField('supplierId');
          }}
        />
        <SupplierSelector
          key={purchasingOrganizationId}
          name="supplierId"
          mode={SupplierPickerModeValues.INVOICE}
          purchasingOrganizationId={purchasingOrganizationId}
          context={supplierPicker}
          onOptionSelect={handleSupplierSelect}
          disabled={!!supplier}
          disabledTip="The invoice is from this supplier"
          description={
            purchaseIds
              ? 'Invoices what this purchase has received from the supplier and not yet invoiced'
              : "Invoices what the supplier's open purchases at the site have received and not yet invoiced"
          }
        />
      </FormSection>

      <FormSection title="Invoice">
        <TextField name="documentNumber" label="Invoice Number" placeholder="As printed by the supplier" />
        <DatePicker name="documentDate" label="Invoice Date" onChange={followDocumentDate} />
        <DatePicker name="taxDate" label="Tax Date" description="Follows the invoice date until changed" />
      </FormSection>

      <FormSection title="Currency" description="One of the supplier's currencies">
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

      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Drafting...">
          Draft Supplier Invoice
        </Button>
      </DialogActions>
    </Form>
  );
};
