import { Button } from '@vritti/quantum-ui/Button';
import { useContextState } from '@vritti/quantum-ui/ContextBar';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { useWorkspaceCurrency } from '@vritti/quantum-ui/hooks';
import { Switch } from '@vritti/quantum-ui/Switch';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useBuyingTermsSections } from '@/components/suppliers/useBuyingTermsSections';
import { useCreateSupplierPoEnrollment, useUpdateSupplierPoEnrollment } from '@/hooks/purchasing-org/suppliers';
import { DEFAULT_DELIVERY_CONTROLS } from '@/schemas/purchase-controls';
import {
  type BuyingTermsFormData,
  buyingTermsFormValues,
  buyingTermsSchema,
  type CreateSupplierPoEnrollmentFormData,
  createSupplierPoEnrollmentSchema,
  DEFAULT_PURCHASE_CONTROLS,
  type SupplierPoEnrollment,
  toBuyingTermsPayload,
} from '@/schemas/supplier-po-enrollments';
import { SupplierPickerModeValues } from '@/schemas/suppliers';
import { type SupplierListOption, SupplierSelector } from '@/selectors/supplier';

interface ExtendSupplierFormProps {
  onSuccess: () => void;
  onCancel: () => void;
}

// Enrolls an organization supplier in the purchasing organization with its buying terms
export const EnrollSupplierForm: React.FC<ExtendSupplierFormProps> = ({ onSuccess, onCancel }) => {
  const workspaceCurrency = useWorkspaceCurrency();
  const form = useForm<CreateSupplierPoEnrollmentFormData>({
    resolver: zodResolver(createSupplierPoEnrollmentSchema),
    defaultValues: {
      currencyCodes: [workspaceCurrency],
      currencyCode: workspaceCurrency,
      fromOwnSite: false,
      ...DEFAULT_PURCHASE_CONTROLS,
      ...DEFAULT_DELIVERY_CONTROLS,
      approvalEnabled: false,
      approverUserIds: [],
      qualityCheckEnabled: false,
      priceTolerancePct: 0,
      estimatedPriceTolerancePct: null,
      qtyTolerancePct: 0,
      amountTolerance: { currency: workspaceCurrency, value: '0' },
      incotermsPlace: '',
      purchasingBlocked: false,
      isActive: true,
    },
  });
  const createMutation = useCreateSupplierPoEnrollment({ onSuccess });
  const supplierPicker = useContextState<SupplierListOption>({});
  const termsSections = useBuyingTermsSections(form, {
    partyId: supplierPicker.selectedOption?.additionals.partyId,
    isInternal: !!supplierPicker.selectedOption?.additionals.supplyingSite,
  });
  // Whom and where orders go to belong to the supplier, so another supplier starts them over
  const resetOrderContact = () => {
    form.resetField('orderPersonId');
    form.resetField('orderEmailCommunicationId');
    form.resetField('orderPhoneCommunicationId');
    form.resetField('orderAddressId');
  };

  // A site of ours moves stock in its legal entity's currency, so of the terms it keeps only the payment term; any other
  // supplier starts on the defaults
  const handleSupplierSelect = (option: SupplierListOption) => {
    const termFields = [
      'fromOwnSite',
      'confirmation',
      'invoicing',
      'ordering',
      'invoiceMatching',
      'underDeliveryTolerancePct',
      'overDeliveryTolerancePct',
      'unlimitedOverDelivery',
      'currencyCodes',
      'currencyCode',
      'paymentTermId',
      'approvalEnabled',
      'approverUserIds',
      'approvalThreshold',
      'minOrderValue',
      'qualityCheckEnabled',
      'priceTolerancePct',
      'estimatedPriceTolerancePct',
      'qtyTolerancePct',
      'amountTolerance',
      'incoterms',
      'incotermsPlace',
    ] as const;
    for (const name of termFields) form.resetField(name);
    if (!option.additionals.supplyingSite) return;
    form.setValue('fromOwnSite', true, { shouldDirty: true });
    form.setValue('currencyCodes', [], { shouldDirty: true });
    form.setValue('currencyCode', undefined, { shouldDirty: true });
    form.setValue('amountTolerance', undefined, { shouldDirty: true });
  };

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
        <SupplierSelector
          name="supplierId"
          label="Supplier"
          mode={SupplierPickerModeValues.ENROLLABLE}
          context={supplierPicker}
          onChange={resetOrderContact}
          onOptionSelect={handleSupplierSelect}
        />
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
        <Button type="submit" loadingText="Enrolling...">
          Enroll Supplier
        </Button>
      </DialogActions>
    </Form>
  );
};

interface EditBuyingTermsFormProps {
  terms: SupplierPoEnrollment;
  onSuccess: () => void;
  onCancel: () => void;
}

// Edits a supplier's buying terms in the purchasing organization
export const EditBuyingTermsForm: React.FC<EditBuyingTermsFormProps> = ({ terms, onSuccess, onCancel }) => {
  const form = useForm<BuyingTermsFormData>({
    resolver: zodResolver(buyingTermsSchema),
    defaultValues: buyingTermsFormValues(terms),
  });
  const updateMutation = useUpdateSupplierPoEnrollment({ onSuccess });
  const termsSections = useBuyingTermsSections(form, {
    partyId: terms.partyId,
    partyType: terms.partyType,
    isInternal: !!terms.supplyingSite,
  });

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
