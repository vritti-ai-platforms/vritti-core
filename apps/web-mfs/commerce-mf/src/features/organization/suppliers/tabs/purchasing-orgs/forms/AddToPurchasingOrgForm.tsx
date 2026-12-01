import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { useWorkspaceCurrency } from '@vritti/quantum-ui/hooks';
import { Switch } from '@vritti/quantum-ui/Switch';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useBuyingTermsSections, useDefaultCurrencyFollowsList } from '@/components/suppliers/useBuyingTermsSections';
import { useCreateSupplierPurchasingOrg } from '@/hooks/organization/suppliers';
import { PurchaseTypeValues } from '@/schemas/purchases';
import {
  type CreateOrgSupplierPurchasingOrgFormData,
  createOrgSupplierPurchasingOrgSchema,
  PurchasingOrganizationPickerModeValues,
  toBuyingTermsPayload,
} from '@/schemas/supplier-purchasing-orgs';
import { PurchasingOrganizationSelector } from '@/selectors/purchasing-organization';

interface AddToPurchasingOrgFormProps {
  supplierId: string;
  onSuccess: () => void;
  onCancel: () => void;
}

// Extends the organization's supplier to one of its purchasing organizations with the buying terms it buys on there
export const AddToPurchasingOrgForm: React.FC<AddToPurchasingOrgFormProps> = ({ supplierId, onSuccess, onCancel }) => {
  const workspaceCurrency = useWorkspaceCurrency();
  const form = useForm<CreateOrgSupplierPurchasingOrgFormData>({
    resolver: zodResolver(createOrgSupplierPurchasingOrgSchema),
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
  const termsSections = useBuyingTermsSections(form);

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
          mode={PurchasingOrganizationPickerModeValues.NOT_EXTENDED_FOR_SUPPLIER}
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
          Add to Purchasing Org
        </Button>
      </DialogActions>
    </Form>
  );
};
