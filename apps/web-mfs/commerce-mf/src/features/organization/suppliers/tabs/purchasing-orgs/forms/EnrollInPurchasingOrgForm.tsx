import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { useWorkspaceCurrency } from '@vritti/quantum-ui/hooks';
import { Switch } from '@vritti/quantum-ui/Switch';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { type BuyingTermsSupplier, useBuyingTermsSections } from '@/components/suppliers/useBuyingTermsSections';
import { useCreateSupplierPoEnrollment } from '@/hooks/organization/suppliers';
import { DEFAULT_DELIVERY_CONTROLS } from '@/schemas/purchase-controls';
import {
  type CreateOrgSupplierPoEnrollmentFormData,
  createOrgSupplierPoEnrollmentSchema,
  DEFAULT_PURCHASE_CONTROLS,
  PurchasingOrganizationPickerModeValues,
  toBuyingTermsPayload,
} from '@/schemas/supplier-po-enrollments';
import { PurchasingOrganizationSelector } from '@/selectors/purchasing-organization';

interface EnrollInPurchasingOrgFormProps {
  supplierId: string;
  supplier: BuyingTermsSupplier;
  onSuccess: () => void;
  onCancel: () => void;
}

// Enrolls the organization's supplier to one of its purchasing organizations with the buying terms it buys on there; a
// site of ours keeps only a payment term
export const EnrollInPurchasingOrgForm: React.FC<EnrollInPurchasingOrgFormProps> = ({
  supplierId,
  supplier,
  onSuccess,
  onCancel,
}) => {
  const workspaceCurrency = useWorkspaceCurrency();
  const form = useForm<CreateOrgSupplierPoEnrollmentFormData>({
    resolver: zodResolver(createOrgSupplierPoEnrollmentSchema),
    defaultValues: {
      ...(supplier.isInternal
        ? { currencyCodes: [] }
        : {
            currencyCodes: [workspaceCurrency],
            currencyCode: workspaceCurrency,
            amountTolerance: { currency: workspaceCurrency, value: '0' },
          }),
      fromOwnSite: supplier.isInternal,
      ...DEFAULT_PURCHASE_CONTROLS,
      ...DEFAULT_DELIVERY_CONTROLS,
      approvalEnabled: false,
      approverUserIds: [],
      qualityCheckEnabled: false,
      priceTolerancePct: 0,
      estimatedPriceTolerancePct: null,
      qtyTolerancePct: 0,
      incotermsPlace: '',
      purchasingBlocked: false,
      isActive: true,
    },
  });
  const createMutation = useCreateSupplierPoEnrollment({ onSuccess });
  const termsSections = useBuyingTermsSections(form, supplier);

  return (
    <Form
      form={form}
      mutation={createMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={({ purchasingOrganizationId, purchasingBlocked, isActive, ...terms }) => ({
        supplierId,
        data: { ...toBuyingTermsPayload(terms), purchasingOrganizationId, purchasingBlocked, isActive },
      })}
    >
      <FormSection title="Purchasing Organization" contentClassName="block">
        <PurchasingOrganizationSelector
          name="purchasingOrganizationId"
          mode={PurchasingOrganizationPickerModeValues.NOT_ENROLLED_FOR_SUPPLIER}
          supplierId={supplierId}
        />
      </FormSection>
      {termsSections}
      <FormSection title="Status">
        <Switch name="isActive" label="Active" description="An inactive supplier takes no new orders there" />
        <Switch
          name="purchasingBlocked"
          label="Purchasing Blocked"
          description="Stops new purchase orders from the purchasing organization"
        />
      </FormSection>
      <DialogActions>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loadingText="Adding...">
          Enroll in Purchase Org
        </Button>
      </DialogActions>
    </Form>
  );
};
