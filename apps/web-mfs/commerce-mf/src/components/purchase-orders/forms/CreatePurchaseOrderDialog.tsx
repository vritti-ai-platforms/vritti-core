import { Button } from '@vritti/quantum-ui/Button';
import { useContextState } from '@vritti/quantum-ui/ContextBar';
import type { CurrencyCode } from '@vritti/quantum-ui/currency';
import { DatePicker } from '@vritti/quantum-ui/Date';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { useWorkspaceCurrency, useWorkspaceTimeZone } from '@vritti/quantum-ui/hooks';
import { Switch } from '@vritti/quantum-ui/Switch';
import { CurrencySelector } from '@vritti/quantum-ui/selects/currency';
import { TextArea } from '@vritti/quantum-ui/TextArea';
import { TextField } from '@vritti/quantum-ui/TextField';
import { isoTodayDate, workspaceTimeZone } from '@vritti/quantum-ui/timezone';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useEffect, useMemo } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { ExchangeRateUsageValues, useProposedExchangeRate } from '@/hooks/shared/useProposedExchangeRate';
import { buildCreatePurchaseOrderSchema, type CreatePurchaseOrderFormData } from '@/schemas/purchase-orders';
import { currenciesDefaultFirst, SupplierPickerModeValues } from '@/schemas/suppliers';
import { PurchasingOrganizationSelector } from '@/selectors/purchasing-organization';
import { SiteSelector } from '@/selectors/site';
import type { SupplierPickerOption } from '@/selectors/supplier';
import { ratioOfRate } from '@/utils/exchangeRatio';
import type { PurchaseOrdersBinding } from '../bindings';

interface CreatePurchaseOrderDialogProps {
  binding: PurchaseOrdersBinding;
  onSuccess: () => void;
  onCancel: () => void;
}

// Raises a draft order in one of the supplier's currencies; across the legal entity's sites, at a site the supplier is
// enrolled at
export const CreatePurchaseOrderDialog: React.FC<CreatePurchaseOrderDialogProps> = ({
  binding,
  onSuccess,
  onCancel,
}) => {
  const SupplierSelector = binding.suppliers.Selector;
  const leCurrencyCode = useWorkspaceCurrency();
  const schema = useMemo(
    () =>
      buildCreatePurchaseOrderSchema({
        requiresSite: binding.spansSites,
        requiresPurchasingOrg: binding.picksPurchasingOrg,
      }),
    [binding.spansSites, binding.picksPurchasingOrg],
  );
  const initialToday = isoTodayDate(useWorkspaceTimeZone());
  const form = useForm<CreatePurchaseOrderFormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      exchangeRate: 1,
      exchangeRateFixed: false,
      orderDate: initialToday,
      taxDate: initialToday,
      notes: '',
    },
  });
  const createMutation = binding.useCreate({ onSuccess });

  // The supplier picked, whose currencies the order can be in, its default first
  const supplierPicker = useContextState<SupplierPickerOption>({});
  const supplierCurrencies: CurrencyCode[] = supplierPicker.selectedOption
    ? currenciesDefaultFirst(supplierPicker.selectedOption.additionals)
    : [];
  const purchasingOrganizationId = useWatch({ control: form.control, name: 'purchasingOrganizationId' });
  const currencyCode = useWatch({ control: form.control, name: 'currencyCode' });
  const needsExchangeRate = !!currencyCode && currencyCode !== leCurrencyCode;
  // The rate starts from the organization's rate in force on the document's date, until another is typed
  const orderDate = useWatch({ control: form.control, name: 'orderDate' });
  const proposedRate = useProposedExchangeRate(
    ExchangeRateUsageValues.PURCHASING,
    { from: currencyCode, to: leCurrencyCode },
    orderDate,
  );
  useEffect(() => {
    if (proposedRate === undefined || form.getFieldState('exchangeRate').isDirty) return;
    form.setValue('exchangeRate', proposedRate);
  }, [proposedRate, form]);

  // Today is the site's day: the dates follow it until edited
  const followSiteToday = (siteId: string | null | undefined) => {
    if (form.getFieldState('orderDate').isDirty) return;
    const siteToday = isoTodayDate(workspaceTimeZone(siteId));
    form.resetField('orderDate', { defaultValue: siteToday });
    if (!form.getFieldState('taxDate').isDirty) form.resetField('taxDate', { defaultValue: siteToday });
  };

  // The tax date follows the order date until it is picked
  const followOrderDate = (date: string | null) => {
    if (date && !form.getFieldState('taxDate').isDirty) form.setValue('taxDate', date);
  };

  // A new supplier sets the currency to its default, and may not be enrolled at the site picked
  const handleSupplierSelect = (option: SupplierPickerOption | null) => {
    if (option) form.setValue('currencyCode', option.additionals.currencyCode, { shouldValidate: true });
    else form.resetField('currencyCode');
    form.resetField('siteId');
    followSiteToday(undefined);
  };

  return (
    <Form
      form={form}
      mutation={createMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={(data) => ({
        ...(binding.picksPurchasingOrg ? { purchasingOrganizationId: data.purchasingOrganizationId } : {}),
        supplierId: data.supplierId,
        siteId: data.siteId,
        currencyCode: data.currencyCode,
        exchangeRate: ratioOfRate(data.exchangeRate),
        exchangeRateFixed: needsExchangeRate && data.exchangeRateFixed,
        orderDate: data.orderDate,
        taxDate: data.taxDate,
        notes: data.notes,
      })}
    >
      <FormSection
        title="Supplier"
        description={binding.spansSites ? 'The site must be one the supplier is enrolled at.' : undefined}
        contentClassName={binding.spansSites ? undefined : 'block'}
      >
        {binding.picksPurchasingOrg && (
          <PurchasingOrganizationSelector
            name="purchasingOrganizationId"
            selectFirst
            onOptionSelect={() => {
              form.resetField('supplierId');
              handleSupplierSelect(null);
            }}
          />
        )}
        <SupplierSelector
          key={purchasingOrganizationId}
          name="supplierId"
          mode={SupplierPickerModeValues.ORDER}
          purchasingOrganizationId={purchasingOrganizationId}
          context={supplierPicker}
          onOptionSelect={handleSupplierSelect}
        />
        {binding.spansSites && (
          <SiteSelector name="siteId" onChange={() => followSiteToday(form.getValues('siteId'))} />
        )}
      </FormSection>

      <FormSection
        title="Currency"
        description={`Lines priced in the supplier's other currencies are converted into it.${
          needsExchangeRate ? ' The rate is editable until the first goods receipt of the order is posted.' : ''
        }`}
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
          />
        )}
        {needsExchangeRate && (
          <Switch
            name="exchangeRateFixed"
            label="Fixed exchange rate"
            description="Goods receipts of this order take this rate. Otherwise each takes the rate on the day it arrives."
          />
        )}
      </FormSection>

      <FormSection
        title="Dates"
        description="Every line follows the tax date unless set on the line; it may be before the order date."
      >
        <DatePicker name="orderDate" label="Order Date" onChange={followOrderDate} />
        <DatePicker name="taxDate" label="Tax Date" />
      </FormSection>

      <FormSection title="Notes" contentClassName="block">
        <TextArea name="notes" label="Notes" />
      </FormSection>

      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Creating...">
          Create Purchase Order
        </Button>
      </DialogActions>
    </Form>
  );
};
