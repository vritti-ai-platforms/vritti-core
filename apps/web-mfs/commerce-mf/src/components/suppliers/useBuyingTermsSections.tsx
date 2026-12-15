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
  // The default currency follows the order currencies: dropping it falls back to the first one left
  const keepDefaultInList = () => {
    const codes = terms.getValues('currencyCodes');
    if (!codes?.length || codes.includes(terms.getValues('currencyCode'))) return;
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
          placeholder="Select currencies"
          multiple
          description="Every currency the supplier quotes and invoices in"
          onChange={keepDefaultInList}
        />
        <CurrencySelector
          name="currencyCode"
          label="Default Currency"
          includeCodes={currencyCodes ?? []}
          disabled={!currencyCodes?.length}
          selectFirst
          description="Purchase orders and quotations start in it; amounts below are in it"
        />
        {!supplier.isInternal && (
          <PaymentTermSelector
            name="paymentTermId"
            label="Payment Term"
            description="The term its purchase orders carry"
          />
        )}
        <CurrencyField
          name="minOrderValue"
          label="Minimum Order Value"
          currencies={[currencyCode]}
          description="Optional; the least an order must come to"
        />
        <Select name="incoterms" label="Incoterms" placeholder="None" options={INCOTERM_OPTIONS} clearable />
        <TextField
          name="incotermsPlace"
          label="Incoterms Place"
          placeholder={incoterms ? 'e.g. Hyderabad' : 'Pick incoterms first'}
          disabled={!incoterms}
        />
        <Switch
          name="confirmationRequired"
          label="Confirmation Required"
          description="The supplier confirms each order before it is delivered"
        />
      </FormSection>

      <FormSection title="Order Contact">
        {orderContactFields({
          partyId: supplier.partyId,
          partyType: supplier.partyType,
          personId: orderPersonId,
          onPersonChange: clearPersonCommunications,
        })}
      </FormSection>

      <FormSection title="Purchase Type" contentClassName="block">
        <RadioGroup
          name="purchaseType"
          label="How its purchases run"
          options={purchaseTypeOptions}
          disabled={supplier.isInternal}
          description={supplier.isInternal ? 'A site of ours always supplies by stock transfer' : undefined}
        />
      </FormSection>

      <FormSection title="Approval">
        <Switch
          name="approvalEnabled"
          label="Approval Required"
          description="Purchase orders over the threshold wait for an approver"
        />
        <CurrencyField
          name="approvalThreshold"
          label="Approval Threshold"
          currencies={[currencyCode]}
          disabled={!approvalEnabled}
          description="Empty sends every purchase order to approval"
        />
        <div className="sm:col-span-2">
          <UserSelector
            name="approverUserIds"
            label="Approvers"
            multiple
            disabled={!approvalEnabled}
            placeholder={approvalEnabled ? 'Select approvers' : 'Turn approval on first'}
          />
        </div>
      </FormSection>

      <FormSection title="Receiving and Matching">
        <Switch
          name="qualityCheckEnabled"
          label="Quality Check"
          description="Receipts wait in each site's quarantine until released"
        />
        <TextField name="priceTolerancePct" label="Price Tolerance (%)" type="number" min={0} />
        <TextField
          name="estimatedPriceTolerancePct"
          label="Estimated Price Tolerance (%)"
          type="number"
          min={0}
          placeholder="Not checked"
        />
        <TextField name="qtyTolerancePct" label="Quantity Tolerance (%)" type="number" min={0} />
        <CurrencyField name="amountTolerance" label="Amount Tolerance" currencies={[currencyCode]} />
      </FormSection>
    </>
  );
}
