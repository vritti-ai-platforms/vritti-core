import { CurrencyField } from '@vritti/quantum-ui/CurrencyField';
import { FormSection } from '@vritti/quantum-ui/Form';
import { RadioGroup, type RadioOption } from '@vritti/quantum-ui/RadioGroup';
import { Select } from '@vritti/quantum-ui/Select';
import { Switch } from '@vritti/quantum-ui/Switch';
import { CurrencySelector } from '@vritti/quantum-ui/selects/currency';
import { TextField } from '@vritti/quantum-ui/TextField';
import { type useForm, useWatch } from 'react-hook-form';
import { deliveryLimitFields } from '@/components/suppliers/deliveryLimitFields';
import { orderContactFields } from '@/components/suppliers/orderContactFields';
import {
  PURCHASE_CONFIRMATION_LABELS,
  PURCHASE_INVOICE_MATCHING_OPTIONS,
  PURCHASE_INVOICING_LABELS,
  PURCHASE_ORDERING_LABELS,
  PurchaseConfirmationValues,
  PurchaseInvoicingValues,
  PurchaseOrderingValues,
} from '@/schemas/purchase-controls';
import {
  type BuyingTermsFormData,
  type CreateOrgSupplierPoEnrollmentFormData,
  type CreateSupplierPoEnrollmentFormData,
  INCOTERM_OPTIONS,
} from '@/schemas/supplier-po-enrollments';
import type { SupplierPartyType } from '@/schemas/suppliers';
import { PaymentTermSelector } from '@/selectors/payment-term';
import { UserSelector } from '@/selectors/user';

const ORDERING_OPTIONS: RadioOption[] = [
  {
    value: PurchaseOrderingValues.ORDER_REQUIRED,
    label: PURCHASE_ORDERING_LABELS.ORDER_REQUIRED,
    description: 'Every purchase goes on a purchase order before anything arrives',
  },
  {
    value: PurchaseOrderingValues.RECEIPT_WITHOUT_ORDER_ALLOWED,
    label: PURCHASE_ORDERING_LABELS.RECEIPT_WITHOUT_ORDER_ALLOWED,
    description: 'Goods are received directly and their purchase order is made behind them',
  },
];

const INVOICING_OPTIONS: RadioOption[] = [
  {
    value: PurchaseInvoicingValues.SUPPLIER_INVOICE,
    label: PURCHASE_INVOICING_LABELS.SUPPLIER_INVOICE,
    description: 'The invoice comes after the goods and is matched to the order and the receipt',
  },
  {
    value: PurchaseInvoicingValues.INVOICE_WITH_GOODS,
    label: PURCHASE_INVOICING_LABELS.INVOICE_WITH_GOODS,
    description: 'The invoice comes with the goods and both are posted together',
  },
  {
    value: PurchaseInvoicingValues.SELF_INVOICING,
    label: PURCHASE_INVOICING_LABELS.SELF_INVOICING,
    description: 'We draft the invoice from each receipt at the order prices',
  },
];

const CONFIRMATION_OPTIONS: RadioOption[] = [
  {
    value: PurchaseConfirmationValues.NONE,
    label: PURCHASE_CONFIRMATION_LABELS.NONE,
    description: 'The goods simply arrive',
  },
  {
    value: PurchaseConfirmationValues.ORDER_CONFIRMATION,
    label: PURCHASE_CONFIRMATION_LABELS.ORDER_CONFIRMATION,
    description: 'The supplier confirms each order',
  },
  {
    value: PurchaseConfirmationValues.INBOUND_DELIVERY,
    label: PURCHASE_CONFIRMATION_LABELS.INBOUND_DELIVERY,
    description: 'The supplier announces each shipment before it arrives',
  },
];

// Any form holding a supplier's buying terms: enrolling it from the purchasing org or the organization, or editing them
export type BuyingTermsForm =
  | ReturnType<typeof useForm<BuyingTermsFormData>>
  | ReturnType<typeof useForm<CreateSupplierPoEnrollmentFormData>>
  | ReturnType<typeof useForm<CreateOrgSupplierPoEnrollmentFormData>>;

// The supplier whose people, emails, phones and addresses its orders can go to, unknown until one is picked, and
// whether it is a site of ours, which moves stock and so takes only a payment term
export interface BuyingTermsSupplier {
  partyId: string | undefined;
  partyType?: SupplierPartyType;
  isInternal: boolean;
}

// The buying terms' sections, shared by enrolling a supplier — from the purchasing org or the organization — and editing
// its terms; returned as elements so they sit directly in the form
export function useBuyingTermsSections(form: BuyingTermsForm, supplier: BuyingTermsSupplier) {
  const terms = form as ReturnType<typeof useForm<BuyingTermsFormData>>;
  const currencyCodes = useWatch({ control: terms.control, name: 'currencyCodes' });
  const currencyCode = useWatch({ control: terms.control, name: 'currencyCode' });
  const approvalEnabled = useWatch({ control: terms.control, name: 'approvalEnabled' });
  const incoterms = useWatch({ control: terms.control, name: 'incoterms' });
  const orderPersonId = useWatch({ control: terms.control, name: 'orderPersonId' });
  const ordering = useWatch({ control: terms.control, name: 'ordering' });
  const invoicing = useWatch({ control: terms.control, name: 'invoicing' });
  const unlimitedOverDelivery = useWatch({ control: terms.control, name: 'unlimitedOverDelivery' });
  const billedBySupplier = invoicing === PurchaseInvoicingValues.SUPPLIER_INVOICE;
  const withoutOrder = ordering === PurchaseOrderingValues.RECEIPT_WITHOUT_ORDER_ALLOWED;
  // A site of ours transfers at cost in its legal entity's currency, so only its payment term applies, on the
  // orders of our other companies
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
          description={
            transfer
              ? 'Orders from our other companies carry it; sites of its own company owe nothing'
              : 'The term its purchase orders carry'
          }
        />
        <CurrencyField
          name="minOrderValue"
          label="Minimum Order Value"
          currencies={amountCurrencies}
          disabled={transfer}
          description="The least an order must come to"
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

      <FormSection
        title="How It Is Bought From"
        description={
          transfer ? 'A site of ours always ships against an order, so there is nothing to choose' : undefined
        }
        contentClassName="flex flex-col gap-6"
      >
        <RadioGroup name="ordering" label="Ordering" options={ORDERING_OPTIONS} disabled={transfer} />
        <RadioGroup
          name="confirmation"
          label="Sent before the Goods"
          options={CONFIRMATION_OPTIONS.map((option) => ({
            ...option,
            disabled: withoutOrder && option.value !== PurchaseConfirmationValues.NONE,
          }))}
          disabled={transfer}
          description={withoutOrder ? 'Goods without an order have nothing to confirm or announce' : undefined}
        />
        <RadioGroup name="invoicing" label="Invoicing" options={INVOICING_OPTIONS} disabled={transfer} />
      </FormSection>

      <FormSection title="Delivery and Invoice" description="Each purchase order line starts with these">
        {deliveryLimitFields({ unlimited: unlimitedOverDelivery, disabled: transfer })}
        <Select
          name="invoiceMatching"
          label="Match Invoice To"
          options={PURCHASE_INVOICE_MATCHING_OPTIONS}
          disabled={transfer || !billedBySupplier}
          disabledTip={transfer ? undefined : 'Only a supplier invoice sent apart from the goods is matched'}
          description="Matched to the order, an invoice can be entered before the goods come"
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
