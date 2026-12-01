import { Select } from '@vritti/quantum-ui/Select';
import { Switch } from '@vritti/quantum-ui/Switch';
import { SUPPLIER_PAYMENT_METHOD_OPTIONS } from '@/schemas/supplier-legal-entities';
import { PartyBankAccountSelector } from '@/selectors/party-bank-account';
import { PaymentTermSelector } from '@/selectors/payment-term';

// A supplier's invoice and payment data in a legal entity, shared by extending it from the legal entity and from the
// organization; the pay-to account is one of the supplier's party's. Returned as elements so they sit directly in the form
export function useSupplierLegalEntityFields(partyId: string | undefined) {
  return (
    <>
      <PaymentTermSelector
        name="defaultPaymentTermId"
        label="Default Payment Term"
        description="For invoices without a purchase order; an order's invoice takes the order's term"
      />
      <Select
        name="defaultPaymentMethod"
        label="Payment Method"
        placeholder="Select a method"
        options={SUPPLIER_PAYMENT_METHOD_OPTIONS}
        clearable
      />
      <PartyBankAccountSelector
        name="partyBankAccountId"
        label="Pay To"
        partyId={partyId}
        clearable
        description="The supplier's bank account this legal entity pays into"
      />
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
