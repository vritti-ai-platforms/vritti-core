import { Switch } from '@vritti/quantum-ui/Switch';
import { PaymentTermSelector } from '@/selectors/payment-term';
import { transferMarkupField } from './transferMarkupField';
import { usePreferredPaymentFields } from './usePreferredPaymentFields';

// A supplier's invoice and payment data in a legal entity, shared by enrolling it from the legal entity and from the
// organization; the preferred bank account is one of the supplier's party's, paid by a method of its country, and an
// internal supplier also takes its transfer markup. Returned as elements so they sit directly in the form
export function useSupplierLeEnrollmentFields(partyId: string | undefined, clearMethod: () => void, internal: boolean) {
  const preferredPaymentFields = usePreferredPaymentFields(partyId, clearMethod);
  return (
    <>
      <PaymentTermSelector
        name="defaultPaymentTermId"
        label="Default Payment Term"
        description="For invoices without a purchase order; an order's invoice takes the order's term"
      />
      {transferMarkupField(internal)}
      {preferredPaymentFields}
      <Switch
        name="paymentBlocked"
        label="Payment Blocked"
        description="Holds payments to this supplier in the legal entity"
      />
      <Switch
        name="postingBlocked"
        label="Posting Blocked"
        description="Stops posting this supplier's invoices and payments in the legal entity"
      />
      <Switch
        name="isActive"
        label="Active"
        description="An inactive supplier takes no new invoices in the legal entity"
      />
    </>
  );
}
