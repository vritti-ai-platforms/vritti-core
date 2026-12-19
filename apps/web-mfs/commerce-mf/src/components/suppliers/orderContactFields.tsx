import { PartyCommunicationPickerModeValues } from '@/schemas/party-communications';
import { PersonPickerModeValues } from '@/schemas/people';
import { type SupplierPartyType, SupplierPartyTypeValues } from '@/schemas/suppliers';
import { PartyAddressSelector } from '@/selectors/party-address';
import { PartyCommunicationSelector } from '@/selectors/party-communication';
import { PersonSelector } from '@/selectors/person';

// A field's current text as its placeholder, else the picker's own
function placeholderOf(text: string | null | undefined) {
  return text ? { placeholder: text } : {};
}

interface OrderContactFieldsOptions {
  // The supplier's company (or person) the people, emails, phones and addresses belong to
  partyId: string | undefined;
  // A supplier that is a person has no contact people; unknown offers them
  partyType?: SupplierPartyType;
  personId: string | null | undefined;
  // Called when the person changes, so the email and phone picked from the last one can be cleared
  onPersonChange: () => void;
  // What each field holds now where its record isn't known (a purchase order keeps only the text)
  current?: { contactName: string | null; email: string | null; phone: string | null; address: string | null };
  // No orders go out, as for a site of ours supplying by stock transfer
  disabled?: boolean;
}

// The fields choosing whom and where a supplier's orders go to: one of its company's contact people, an email and a
// phone of the company or of that person, and one of its addresses; returned as elements so they sit directly in a form
export function orderContactFields({
  partyId,
  partyType,
  personId,
  onPersonChange,
  current,
  disabled = false,
}: OrderContactFieldsOptions) {
  const hasContactPeople = partyType !== SupplierPartyTypeValues.PERSON;

  return (
    <>
      {hasContactPeople && (
        <PersonSelector
          name="orderPersonId"
          label="Order Person"
          mode={PersonPickerModeValues.CONTACT_OF}
          companyId={partyId}
          placeholder={current?.contactName ?? (partyId ? 'Select a contact person' : 'Select a supplier first')}
          disabled={disabled || !partyId}
          clearable
          onChange={onPersonChange}
        />
      )}
      <PartyCommunicationSelector
        name="orderEmailCommunicationId"
        mode={PartyCommunicationPickerModeValues.ORDERING}
        partyId={partyId}
        personId={hasContactPeople && personId ? personId : undefined}
        channel="EMAIL"
        {...placeholderOf(current?.email)}
        disabled={disabled}
        clearable
      />
      <PartyCommunicationSelector
        name="orderPhoneCommunicationId"
        mode={PartyCommunicationPickerModeValues.ORDERING}
        partyId={partyId}
        personId={hasContactPeople && personId ? personId : undefined}
        channel="PHONE"
        {...placeholderOf(current?.phone)}
        disabled={disabled}
        clearable
      />
      <PartyAddressSelector
        name="orderAddressId"
        label="Order Address"
        partyId={partyId}
        {...placeholderOf(current?.address)}
        disabled={disabled}
        clearable
      />
    </>
  );
}
