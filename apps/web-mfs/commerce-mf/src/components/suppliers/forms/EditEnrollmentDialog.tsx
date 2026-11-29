import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { usePartyHasSalesTaxRegistration } from '@/hooks/organization/party-tax-registrations';
import {
  type EnrolledSupplierEnrollmentRow,
  type SupplierEnrollmentKey,
  type UpdateSupplierEnrollmentFormData,
  updateSupplierEnrollmentSchema,
} from '@/schemas/supplier-enrollments';
import { PartyBankAccountSelector } from '@/selectors/party-bank-account';
import { PartyCommunicationSelector } from '@/selectors/party-communication';
import { PartyContactSelector } from '@/selectors/party-contact';
import { PartyTaxRegistrationSelector } from '@/selectors/party-tax-registration';
import { PaymentTermSelector } from '@/selectors/payment-term';
import type { SupplierEnrollmentBinding } from '../bindings';
import { NoTaxIdentityAlert } from '../NoTaxIdentityAlert';

interface EditEnrollmentDialogProps {
  binding: SupplierEnrollmentBinding;
  pair: SupplierEnrollmentKey;
  enrollment: EnrolledSupplierEnrollmentRow;
  onSuccess: () => void;
  onCancel: () => void;
}

export const EditEnrollmentDialog: React.FC<EditEnrollmentDialogProps> = ({
  binding,
  pair,
  enrollment,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<UpdateSupplierEnrollmentFormData>({
    resolver: zodResolver(updateSupplierEnrollmentSchema),
    defaultValues: {
      paymentTermId: enrollment.paymentTermId,
      partyTaxRegistrationId: enrollment.partyTaxRegistrationId ?? undefined,
      partyBankAccountId: enrollment.partyBankAccountId ?? undefined,
      orderRelationshipId: enrollment.orderRelationshipId ?? undefined,
      orderEmailCommunicationId: enrollment.orderEmailCommunicationId,
      orderPhoneCommunicationId: enrollment.orderPhoneCommunicationId,
    },
  });

  const party = binding.useSupplierParty(pair.supplierId);
  const partyId = party?.partyId;
  const { data: hasSalesTaxRegistration } = usePartyHasSalesTaxRegistration(partyId);
  const updateMutation = binding.useUpdateEnrollment({ onSuccess });

  return (
    <Form
      form={form}
      mutation={updateMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({
        ...pair,
        data: {
          paymentTermId: data.paymentTermId,
          partyTaxRegistrationId: data.partyTaxRegistrationId ?? null,
          partyBankAccountId: data.partyBankAccountId || null,
          orderRelationshipId: data.orderRelationshipId || null,
          orderEmailCommunicationId: data.orderEmailCommunicationId,
          orderPhoneCommunicationId: data.orderPhoneCommunicationId,
        },
      })}
    >
      <div className="flex flex-col gap-6">
        <FormSection title="Enrollment" contentClassName="flex flex-col gap-4">
          <NoTaxIdentityAlert partyTaxId={party?.partyTaxId} hasSalesTaxRegistration={hasSalesTaxRegistration} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <PaymentTermSelector name="paymentTermId" />
            <PartyBankAccountSelector name="partyBankAccountId" partyId={partyId} />
            <div className="sm:col-span-2">
              <PartyTaxRegistrationSelector
                name="partyTaxRegistrationId"
                partyId={partyId}
                salesTaxOnly
                clearable
                description="The registration the site is invoiced under; leave empty if the supplier is unregistered"
              />
            </div>
          </div>
        </FormSection>

        <FormSection
          title="Ordering"
          description="Who the site's purchase orders go to, and where"
          contentClassName="grid grid-cols-1 gap-4 sm:grid-cols-3"
        >
          <PartyContactSelector name="orderRelationshipId" partyId={partyId} contactFunction="ORDER" />
          <PartyCommunicationSelector name="orderEmailCommunicationId" partyId={partyId} channel="EMAIL" />
          <PartyCommunicationSelector name="orderPhoneCommunicationId" partyId={partyId} channel="PHONE" />
        </FormSection>
      </div>
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          Save Changes
        </Button>
      </DialogActions>
    </Form>
  );
};
