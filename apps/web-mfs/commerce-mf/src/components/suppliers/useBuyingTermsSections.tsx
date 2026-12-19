import { CurrencyField } from '@vritti/quantum-ui/CurrencyField';
import { FormSection } from '@vritti/quantum-ui/Form';
import { RadioGroup } from '@vritti/quantum-ui/RadioGroup';
import { Select } from '@vritti/quantum-ui/Select';
import { Switch } from '@vritti/quantum-ui/Switch';
import { CurrencySelector } from '@vritti/quantum-ui/selects/currency';
import { TextField } from '@vritti/quantum-ui/TextField';
import { type useForm, useWatch } from 'react-hook-form';
import { orderContactFields } from '@/components/suppliers/orderContactFields';
import { usePurchaseTypeOptions } from '@/components/suppliers/usePurchaseTypeOptions';
import {
  type BuyingTermsFormData,
  type CreateOrgSupplierPoEnrollmentFormData,
  type CreateSupplierPoEnrollmentFormData,
  INCOTERM_OPTIONS,
  type SupplierPoEnrollment,
} from '@/schemas/supplier-po-enrollments';
import type { SupplierPartyType } from '@/schemas/suppliers';
import { PaymentTermSelector } from '@/selectors/payment-term';
import { UserSelector } from '@/selectors/user';

// Any form holding a supplier's buying terms: enrolling it from the purchasing org or the organization, or editing them
export type BuyingTermsForm =
  | ReturnType<typeof useForm<BuyingTermsFormData>>
  | ReturnType<typeof useForm<CreateSupplierPoEnrollmentFormData>>
  | ReturnType<typeof useForm<CreateOrgSupplierPoEnrollmentFormData>>;

// The supplier whose people, emails, phones and addresses its orders can go to, unknown until one is picked, and
// whether it is a site of ours, bought from by stock transfer with no payment term
export interface BuyingTermsSupplier {
  partyId: string | undefined;
  partyType?: SupplierPartyType;
  isInternal: boolean;
}

// The buying terms' sections, shared by enrolling a supplier — from the purchasing org or the organization — and editing
// its terms; returned as elements so they sit directly in the form
export function useBuyingTermsSections(
  form: BuyingTermsForm,
  supplier: BuyingTermsSupplier,
  current?: SupplierPoEnrollment,
) {
  const terms = form as ReturnType<typeof useForm<BuyingTermsFormData>>;
  const currencyCodes = useWatch({ control: terms.control, name: 'currencyCodes' });
  const currencyCode = useWatch({ control: terms.control, name: 'currencyCode' });
  const approvalEnabled = useWatch({ control: terms.control, name: 'approvalEnabled' });
  const incoterms = useWatch({ control: terms.control, name: 'incoterms' });
  const orderPersonId = useWatch({ control: terms.control, name: 'orderPersonId' });
  const purchaseTypeOptions = usePurchaseTypeOptions(supplier.isInternal, current?.purchaseType);
  // A site of ours transfers at cost in its legal entity's currency, so none of the terms apply to it
  const transfer = supplier.isInternal;
  const amountCurrencies = currencyCode ? [currencyCode] : [];
  // The default currency follows the order currencies: dropping it falls back to the first one left
  const keepDefaultInList = () => {
    const codes = terms.getValues('currencyCodes');
    const current = terms.getValues('currencyCode');
    if (!codes?.length || (current && codes.includes(current))) return;
    terms.setValue('currencyCode', codes[0], { shouldValidate: true });
  };

  // The email and phone may be the last person's, so a new person starts them over
  const clearPersonCommunications = () => {
    terms.setValue('orderEmailCommunicationId', undefined, { shouldDirty: true });
    terms.setValue('orderPhoneCommunicationId', undefined, { shouldDirty: true });
  };

  return (
    <>
      <FormSection title="Ordering">
        <CurrencySelector
          name="currencyCodes"
          label="Order Currencies"
          placeholder={transfer ? "Its legal entity's currency" : 'Select currencies'}
          multiple
          disabled={transfer}
          description={
            transfer
              ? "A site of ours transfers in its legal entity's currency"
              : 'Every currency the supplier quotes and invoices in'
          }
          onChange={keepDefaultInList}
        />
        <CurrencySelector
          name="currencyCode"
          label="Default Currency"
          includeCodes={currencyCodes ?? []}
          placeholder={transfer ? "Its legal entity's currency" : undefined}
          disabled={transfer || !currencyCodes?.length}
          selectFirst
          description="Purchase orders and quotations start in it; amounts below are in it"
        />
        <PaymentTermSelector
          name="paymentTermId"
          label="Payment Term"
          disabled={transfer}
          description={transfer ? 'A transfer between our sites is not paid for' : 'The term its purchase orders carry'}
        />
        <CurrencyField
          name="minOrderValue"
          label="Minimum Order Value"
          currencies={amountCurrencies}
          disabled={transfer}
          description="Optional; the least an order must come to"
        />
        <Select
          name="incoterms"
          label="Incoterms"
          placeholder="None"
          options={INCOTERM_OPTIONS}
          clearable
          disabled={transfer}
        />
        <TextField
          name="incotermsPlace"
          label="Incoterms Place"
          placeholder={incoterms ? 'e.g. Hyderabad' : 'Pick incoterms first'}
          disabled={transfer || !incoterms}
        />
        <Switch
          name="confirmationRequired"
          label="Confirmation Required"
          disabled={transfer}
          description="The supplier confirms each order before it is delivered"
        />
      </FormSection>

      <FormSection title="Order Contact">
        {orderContactFields({
          partyId: supplier.partyId,
          partyType: supplier.partyType,
          personId: orderPersonId,
          onPersonChange: clearPersonCommunications,
          disabled: transfer,
        })}
      </FormSection>

      <FormSection title="Purchase Type" contentClassName="block">
        <RadioGroup
          name="purchaseType"
          label="How its purchases run"
          options={purchaseTypeOptions}
          disabled={transfer}
          description={transfer ? 'A site of ours always supplies by stock transfer' : undefined}
        />
      </FormSection>

      <FormSection title="Approval">
        <Switch
          name="approvalEnabled"
          label="Approval Required"
          disabled={transfer}
          description="Purchase orders over the threshold wait for an approver"
        />
        <CurrencyField
          name="approvalThreshold"
          label="Approval Threshold"
          currencies={amountCurrencies}
          disabled={transfer || !approvalEnabled}
          description="Empty sends every purchase order to approval"
        />
        <div className="sm:col-span-2">
          <UserSelector
            name="approverUserIds"
            label="Approvers"
            multiple
            disabled={transfer || !approvalEnabled}
            placeholder={approvalEnabled ? 'Select approvers' : 'Turn approval on first'}
          />
        </div>
      </FormSection>

      <FormSection title="Receiving and Matching">
        <Switch
          name="qualityCheckEnabled"
          label="Quality Check"
          disabled={transfer}
          description="Receipts wait in each site's quarantine until released"
        />
        <TextField name="priceTolerancePct" label="Price Tolerance (%)" type="number" min={0} disabled={transfer} />
        <TextField
          name="estimatedPriceTolerancePct"
          label="Estimated Price Tolerance (%)"
          type="number"
          min={0}
          placeholder="Not checked"
          disabled={transfer}
        />
        <TextField name="qtyTolerancePct" label="Quantity Tolerance (%)" type="number" min={0} disabled={transfer} />
        <CurrencyField
          name="amountTolerance"
          label="Amount Tolerance"
          currencies={amountCurrencies}
          disabled={transfer}
        />
      </FormSection>
    </>
  );
}
