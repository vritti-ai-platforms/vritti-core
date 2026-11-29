import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { useWorkspaceCurrency } from '@vritti/quantum-ui/hooks';
import { Select } from '@vritti/quantum-ui/Select';
import { Switch } from '@vritti/quantum-ui/Switch';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useEffect } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { usePartyHasSalesTaxRegistration } from '@/hooks/organization/party-tax-registrations';
import { usePurchaseTypes } from '@/hooks/organization/purchase-types';
import { PurchaseTypeValues } from '@/schemas/purchases';
import {
  type CreateSupplierEnrollmentFormData,
  createSupplierEnrollmentSchema,
  type SupplierEnrollmentKey,
  SupplierEnrollmentStatusValues,
  toPurchasingPayload,
} from '@/schemas/supplier-enrollments';
import { EnrolledSiteSelector } from '@/selectors/enrolled-site';
import { PartyCommunicationSelector } from '@/selectors/party-communication';
import { PaymentTermSelector } from '@/selectors/payment-term';
import { SiteSupplierSelector } from '@/selectors/site-supplier';
import type { SupplierEnrollmentBinding } from '../bindings';
import { NoTaxIdentityAlert } from '../NoTaxIdentityAlert';
import { usePurchaseTypeOptions } from '../usePurchaseTypeOptions';
import { purchasingSections } from './purchasingSections';

interface EnrollDialogProps {
  binding: SupplierEnrollmentBinding;
  // The fixed side(s) of the pair; the side left out is picked in the dialog from the not-enrolled ones
  pair: Partial<SupplierEnrollmentKey>;
  onSuccess: () => void;
  onCancel: () => void;
}

// The dialog width that fits the form: the legal entity sets purchasing up along with the enrollment
export function enrollDialogClassName(binding: SupplierEnrollmentBinding): string {
  return binding.purchasing ? 'max-w-4xl' : 'max-w-2xl';
}

export const EnrollDialog: React.FC<EnrollDialogProps> = ({ binding, pair, onSuccess, onCancel }) => {
  const leCurrencyCode = useWorkspaceCurrency();
  const withPurchasing = Boolean(binding.purchasing);
  const form = useForm<CreateSupplierEnrollmentFormData>({
    resolver: zodResolver(createSupplierEnrollmentSchema),
    defaultValues: {
      supplierId: pair.supplierId,
      siteId: pair.siteId,
      isActive: true,
      purchaseType: PurchaseTypeValues.STANDARD,
      approvalEnabled: false,
      approverUserIds: [],
      qualityCheckEnabled: false,
      priceTolerancePct: 0,
      qtyTolerancePct: 0,
      amountTolerance: { currency: leCurrencyCode, value: '0' },
    },
  });
  const [supplierId, siteId, purchaseType, approvalEnabled, qualityCheckEnabled] = useWatch({
    control: form.control,
    name: ['supplierId', 'siteId', 'purchaseType', 'approvalEnabled', 'qualityCheckEnabled'],
  });
  const party = binding.useSupplierParty(supplierId);
  const partyId = party?.partyId;
  const { data: hasSalesTaxRegistration } = usePartyHasSalesTaxRegistration(partyId);
  const { typeOf } = usePurchaseTypes();
  const typeOptions = usePurchaseTypeOptions();

  // Starts the payment term from the supplier's default once the supplier is known
  useEffect(() => {
    if (party && !form.getValues('paymentTermId')) form.setValue('paymentTermId', party.defaultPaymentTermId);
  }, [party, form]);

  const createMutation = binding.useCreateEnrollment({ onSuccess });

  return (
    <Form
      form={form}
      mutation={createMutation}
      resetOnSuccess
      onCancel={onCancel}
      transformSubmit={(data) => ({
        supplierId: data.supplierId,
        siteId: data.siteId,
        paymentTermId: data.paymentTermId,
        partyTaxRegistrationId: data.partyTaxRegistrationId ?? undefined,
        partyBankAccountId: data.partyBankAccountId ?? undefined,
        orderRelationshipId: data.orderRelationshipId ?? undefined,
        orderEmailCommunicationId: data.orderEmailCommunicationId,
        orderPhoneCommunicationId: data.orderPhoneCommunicationId,
        isActive: data.isActive,
        purchasing: withPurchasing ? toPurchasingPayload(data, leCurrencyCode) : undefined,
      })}
    >
      <div className="flex flex-col gap-6">
        <FormSection title="Enrollment" contentClassName="flex flex-col gap-4">
          <NoTaxIdentityAlert partyTaxId={party?.partyTaxId} hasSalesTaxRegistration={hasSalesTaxRegistration} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {!pair.supplierId && (
              <div className="sm:col-span-2">
                <SiteSupplierSelector
                  name="supplierId"
                  enrollmentStatus={SupplierEnrollmentStatusValues.NOT_ENROLLED}
                  onOptionSelect={(option) => {
                    if (option?.value === supplierId) return;
                    form.resetField('paymentTermId');
                    form.resetField('partyTaxRegistrationId');
                    form.resetField('partyBankAccountId');
                    form.resetField('orderRelationshipId');
                    form.resetField('orderEmailCommunicationId');
                    form.resetField('orderPhoneCommunicationId');
                  }}
                />
              </div>
            )}
            {!pair.siteId && (
              <div className="sm:col-span-2">
                <EnrolledSiteSelector
                  name="siteId"
                  supplierId={supplierId}
                  isEnrolled={false}
                  onOptionSelect={(option) => {
                    if (option?.value === siteId) return;
                    form.resetField('quarantineLocationId');
                  }}
                />
              </div>
            )}
            <PaymentTermSelector name="paymentTermId" />
            <Select
              name="partyBankAccountId"
              label="Bank Account"
              placeholder={partyId ? 'Select a bank account' : 'Select a supplier first'}
              searchable
              disabled={!partyId}
              optionsEndpoint={partyId ? 'commerce-api/select-api/party-bank-accounts' : undefined}
              params={partyId ? { partyId } : undefined}
            />
            <div className="sm:col-span-2">
              <Select
                name="partyTaxRegistrationId"
                label="Tax Registration"
                placeholder={partyId ? 'Select the registration the site is invoiced under' : 'Select a supplier first'}
                description="Leave empty if the supplier is unregistered"
                searchable
                clearable
                disabled={!partyId}
                optionsEndpoint={partyId ? 'commerce-api/select-api/party-tax-registrations' : undefined}
                params={partyId ? { partyId, salesTaxOnly: true } : undefined}
              />
            </div>
          </div>
        </FormSection>

        <FormSection
          title="Ordering"
          description="Who the site's purchase orders go to, and where"
          contentClassName="grid grid-cols-1 gap-4 sm:grid-cols-3"
        >
          <Select
            name="orderRelationshipId"
            label="Order Contact"
            placeholder={partyId ? 'Select an order contact' : 'Select a supplier first'}
            searchable
            disabled={!partyId}
            optionsEndpoint={partyId ? 'commerce-api/select-api/party-contacts' : undefined}
            params={partyId ? { partyId, function: 'ORDER' } : undefined}
          />
          <PartyCommunicationSelector name="orderEmailCommunicationId" partyId={partyId} channel="EMAIL" />
          <PartyCommunicationSelector name="orderPhoneCommunicationId" partyId={partyId} channel="PHONE" />
        </FormSection>

        {withPurchasing &&
          purchasingSections({
            typeOptions,
            type: typeOf(purchaseType),
            siteId,
            approvalEnabled,
            qualityCheckEnabled,
            leCurrencyCode,
          })}

        <FormSection title="Status" contentClassName="block">
          <Switch
            name="isActive"
            label="Active"
            description="An inactive enrollment stops the site buying from the supplier"
          />
        </FormSection>
      </div>
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Enrolling...">
          Enroll Supplier
        </Button>
      </DialogActions>
    </Form>
  );
};
