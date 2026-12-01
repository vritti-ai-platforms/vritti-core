import { Button } from '@vritti/quantum-ui/Button';
import { CurrencyField } from '@vritti/quantum-ui/CurrencyField';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { useWorkspaceCurrency } from '@vritti/quantum-ui/hooks';
import { RadioGroup } from '@vritti/quantum-ui/RadioGroup';
import { Select } from '@vritti/quantum-ui/Select';
import { Switch } from '@vritti/quantum-ui/Switch';
import { CurrencySelector } from '@vritti/quantum-ui/selects/currency';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useEffect } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { usePurchaseTypeOptions } from '@/components/suppliers/usePurchaseTypeOptions';
import { useCreateSupplierPurchasingOrg, useUpdateSupplierPurchasingOrg } from '@/hooks/purchasing-org/suppliers';
import { PurchaseTypeValues } from '@/schemas/purchases';
import {
  type BuyingTermsFormData,
  buyingTermsFormValues,
  buyingTermsSchema,
  type CreateSupplierPurchasingOrgFormData,
  createSupplierPurchasingOrgSchema,
  INCOTERM_OPTIONS,
  type SupplierPurchasingOrg,
  toBuyingTermsPayload,
} from '@/schemas/supplier-purchasing-orgs';
import { PaymentTermSelector } from '@/selectors/payment-term';
import { SupplierSelector } from '@/selectors/supplier';
import { UserSelector } from '@/selectors/user';

interface ExtendSupplierFormProps {
  onSuccess: () => void;
  onCancel: () => void;
}

// Extends an organization supplier to the purchasing organization with its buying terms
export const ExtendSupplierForm: React.FC<ExtendSupplierFormProps> = ({ onSuccess, onCancel }) => {
  const workspaceCurrency = useWorkspaceCurrency();
  const form = useForm<CreateSupplierPurchasingOrgFormData>({
    resolver: zodResolver(createSupplierPurchasingOrgSchema),
    defaultValues: {
      currencyCodes: [workspaceCurrency],
      currencyCode: workspaceCurrency,
      purchaseType: PurchaseTypeValues.STANDARD,
      approvalEnabled: false,
      approverUserIds: [],
      qualityCheckEnabled: false,
      priceTolerancePct: 0,
      qtyTolerancePct: 0,
      amountTolerance: { currency: workspaceCurrency, value: '0' },
      incotermsPlace: '',
      confirmationRequired: false,
      purchasingBlocked: false,
      isActive: true,
    },
  });
  const createMutation = useCreateSupplierPurchasingOrg({ onSuccess });
  useDefaultCurrencyFollowsList(form);
  const termsSections = useTermsSections(form);

  return (
    <Form
      form={form}
      mutation={createMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={({ supplierId, purchasingBlocked, isActive, ...terms }) => ({
        ...toBuyingTermsPayload(terms),
        supplierId,
        purchasingBlocked,
        isActive,
      })}
    >
      <FormSection title="Supplier" contentClassName="block">
        <SupplierSelector name="supplierId" label="Supplier" />
      </FormSection>
      {termsSections}
      <FormSection title="Status">
        <Switch name="isActive" label="Active" description="An inactive supplier takes no new orders here" />
        <Switch
          name="purchasingBlocked"
          label="Purchasing Blocked"
          description="Stops new purchase orders from this purchasing organization"
        />
      </FormSection>
      <DialogActions>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loadingText="Extending...">
          Extend Supplier
        </Button>
      </DialogActions>
    </Form>
  );
};

interface EditBuyingTermsFormProps {
  terms: SupplierPurchasingOrg;
  onSuccess: () => void;
  onCancel: () => void;
}

// Edits a supplier's buying terms in the purchasing organization
export const EditBuyingTermsForm: React.FC<EditBuyingTermsFormProps> = ({ terms, onSuccess, onCancel }) => {
  const form = useForm<BuyingTermsFormData>({
    resolver: zodResolver(buyingTermsSchema),
    defaultValues: buyingTermsFormValues(terms),
  });
  const updateMutation = useUpdateSupplierPurchasingOrg({ onSuccess });
  useDefaultCurrencyFollowsList(form);
  const termsSections = useTermsSections(form, terms);

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({ supplierId: terms.supplierId, data: toBuyingTermsPayload(data) })}
    >
      {termsSections}
      <DialogActions>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          Save Terms
        </Button>
      </DialogActions>
    </Form>
  );
};

type TermsForm =
  | ReturnType<typeof useForm<BuyingTermsFormData>>
  | ReturnType<typeof useForm<CreateSupplierPurchasingOrgFormData>>;

// The default currency follows the order currencies: dropping it falls back to the first one left
function useDefaultCurrencyFollowsList(form: TermsForm) {
  const terms = form as ReturnType<typeof useForm<BuyingTermsFormData>>;
  const currencyCodes = useWatch({ control: terms.control, name: 'currencyCodes' });
  const currencyCode = useWatch({ control: terms.control, name: 'currencyCode' });
  useEffect(() => {
    if (!currencyCodes?.length || currencyCodes.includes(currencyCode)) return;
    terms.setValue('currencyCode', currencyCodes[0], { shouldValidate: true });
  }, [currencyCodes, currencyCode, terms]);
}

// The buying terms' sections, shared by extending a supplier and editing its terms; returned as elements so they sit
// directly in the form
function useTermsSections(form: TermsForm, current?: SupplierPurchasingOrg) {
  const terms = form as ReturnType<typeof useForm<BuyingTermsFormData>>;
  const currencyCodes = useWatch({ control: terms.control, name: 'currencyCodes' });
  const currencyCode = useWatch({ control: terms.control, name: 'currencyCode' });
  const approvalEnabled = useWatch({ control: terms.control, name: 'approvalEnabled' });
  const incoterms = useWatch({ control: terms.control, name: 'incoterms' });
  const purchaseTypeOptions = usePurchaseTypeOptions(current?.purchaseType);

  return (
    <>
      <FormSection title="Ordering">
        <CurrencySelector
          name="currencyCodes"
          label="Order Currencies"
          placeholder="Select currencies"
          multiple
          description="Every currency the supplier quotes and invoices in"
        />
        <CurrencySelector
          name="currencyCode"
          label="Default Currency"
          includeCodes={currencyCodes ?? []}
          disabled={!currencyCodes?.length}
          description="Purchase orders and quotations start in it; amounts below are in it"
        />
        <PaymentTermSelector
          name="paymentTermId"
          label="Payment Term"
          description="The term its purchase orders carry"
        />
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

      <FormSection title="Purchase Type" contentClassName="block">
        <RadioGroup name="purchaseType" label="How its purchases run" options={purchaseTypeOptions} />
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
        <TextField name="qtyTolerancePct" label="Quantity Tolerance (%)" type="number" min={0} />
        <CurrencyField name="amountTolerance" label="Amount Tolerance" currencies={[currencyCode]} />
      </FormSection>
    </>
  );
}
