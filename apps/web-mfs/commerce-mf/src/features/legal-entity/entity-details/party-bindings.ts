import { LE_ENTITY_DETAILS } from '@vritti/commerce-permissions/entity-details';
import { NumberHolderValues } from '@vritti/country-rules/identifiers';
import type {
  AddressesBinding,
  BankAccountsBinding,
  CommunicationsBinding,
  ContactsBinding,
  IdentifiersBinding,
  LicensesBinding,
  RegistrationsBinding,
} from '@/components/party/bindings';
import {
  LE_ENTITY_DETAILS_ADDRESSES_TABLE_KEY,
  LE_ENTITY_DETAILS_BANK_ACCOUNTS_TABLE_KEY,
  LE_ENTITY_DETAILS_COMMUNICATIONS_TABLE_KEY,
  LE_ENTITY_DETAILS_CONTACTS_TABLE_KEY,
  LE_ENTITY_DETAILS_IDENTIFIERS_TABLE_KEY,
  LE_ENTITY_DETAILS_LICENSES_TABLE_KEY,
  LE_ENTITY_DETAILS_REGISTRATIONS_TABLE_KEY,
  useAddLegalEntityAddress,
  useAddLegalEntityContact,
  useAddLegalEntityIdentifier,
  useCreateLegalEntityBankAccount,
  useCreateLegalEntityCommunication,
  useCreateLegalEntityLicense,
  useCreateLegalEntityRegistration,
  useDeleteLegalEntityBankAccount,
  useDeleteLegalEntityCommunication,
  useDeleteLegalEntityLicense,
  useDeleteLegalEntityRegistration,
  useLegalEntityAddresses,
  useLegalEntityBankAccountsTable,
  useLegalEntityCommunicationsTable,
  useLegalEntityContactsTable,
  useLegalEntityIdentifiers,
  useLegalEntityLicensesTable,
  useLegalEntityRegistrationsTable,
  useRemoveLegalEntityAddress,
  useRemoveLegalEntityContact,
  useRemoveLegalEntityIdentifier,
  useSetLegalEntityBankAccountActive,
  useSetLegalEntityRegistrationActive,
  useUpdateLegalEntityAddress,
  useUpdateLegalEntityBankAccount,
  useUpdateLegalEntityCommunication,
  useUpdateLegalEntityContact,
  useUpdateLegalEntityLicense,
  useUpdateLegalEntityRegistration,
} from '@/hooks/legal-entity/entity-details';

// The legal entity's endpoints resolve its party from the session, so these bindings ignore the party id the shared
// tabs pass
export const legalEntityBindings: {
  identifiers: IdentifiersBinding;
  addresses: AddressesBinding;
  registrations: RegistrationsBinding;
  licenses: LicensesBinding;
  bankAccounts: BankAccountsBinding;
  communications: CommunicationsBinding;
  contacts: ContactsBinding;
} = {
  identifiers: {
    permissions: LE_ENTITY_DETAILS.identifiers,
    slug: () => 'commerce-le-entity-details-identifiers',
    queryKey: () => LE_ENTITY_DETAILS_IDENTIFIERS_TABLE_KEY,
    emptyDescription: "Record your legal entity's identifiers like its tax ID or LEI.",
    holder: NumberHolderValues.COMPANY,
    useList: () => useLegalEntityIdentifiers(),
    useCreate: (_partyId, options) => useAddLegalEntityIdentifier(options),
    useRemove: (_partyId, options) => useRemoveLegalEntityIdentifier(options),
  },
  addresses: {
    permissions: LE_ENTITY_DETAILS.addresses,
    slug: () => 'commerce-le-entity-details-addresses',
    queryKey: () => LE_ENTITY_DETAILS_ADDRESSES_TABLE_KEY,
    emptyDescription: "Record your legal entity's registered, billing, or shipping addresses.",
    useList: () => useLegalEntityAddresses(),
    useCreate: (_partyId, options) => useAddLegalEntityAddress(options),
    useUpdate: (_partyId, options) => useUpdateLegalEntityAddress(options),
    useRemove: (_partyId, options) => useRemoveLegalEntityAddress(options),
  },
  registrations: {
    permissions: LE_ENTITY_DETAILS.taxRegistrations,
    slug: () => 'commerce-le-entity-details-registrations',
    queryKey: () => LE_ENTITY_DETAILS_REGISTRATIONS_TABLE_KEY,
    emptyDescription: "Record your legal entity's tax registration numbers per jurisdiction.",
    useList: () => useLegalEntityRegistrationsTable(),
    useCreate: (_partyId, options) => useCreateLegalEntityRegistration(options),
    useUpdate: (_partyId, options) => useUpdateLegalEntityRegistration(options),
    useSetActive: (_partyId, options) => useSetLegalEntityRegistrationActive(options),
    useRemove: (_partyId, options) => useDeleteLegalEntityRegistration(options),
  },
  licenses: {
    permissions: LE_ENTITY_DETAILS.licenses,
    slug: () => 'commerce-le-entity-details-licenses',
    queryKey: () => LE_ENTITY_DETAILS_LICENSES_TABLE_KEY,
    emptyDescription: 'Record regulatory licenses like drug, excise, or FSSAI held by your legal entity.',
    useList: () => useLegalEntityLicensesTable(),
    useCreate: (_partyId, options) => useCreateLegalEntityLicense(options),
    useUpdate: (_partyId, options) => useUpdateLegalEntityLicense(options),
    useRemove: (_partyId, options) => useDeleteLegalEntityLicense(options),
  },
  bankAccounts: {
    permissions: { ...LE_ENTITY_DETAILS.bankAccounts, toggle: LE_ENTITY_DETAILS.bankAccounts.edit },
    slug: () => 'commerce-le-entity-details-bank-accounts',
    queryKey: () => LE_ENTITY_DETAILS_BANK_ACCOUNTS_TABLE_KEY,
    emptyDescription: 'Record the bank accounts your legal entity is paid into and pays from.',
    useList: () => useLegalEntityBankAccountsTable(),
    useCreate: (_partyId, options) => useCreateLegalEntityBankAccount(options),
    useUpdate: (_partyId, options) => useUpdateLegalEntityBankAccount(options),
    useSetActive: (_partyId, options) => useSetLegalEntityBankAccountActive(options),
    useRemove: (_partyId, options) => useDeleteLegalEntityBankAccount(options),
  },
  communications: {
    permissions: LE_ENTITY_DETAILS.communications,
    slug: () => 'commerce-le-entity-details-communications',
    queryKey: () => LE_ENTITY_DETAILS_COMMUNICATIONS_TABLE_KEY,
    emptyDescription: "Record your legal entity's email addresses and phone numbers.",
    useList: () => useLegalEntityCommunicationsTable(),
    useCreate: (_partyId, options) => useCreateLegalEntityCommunication(options),
    useUpdate: (_partyId, options) => useUpdateLegalEntityCommunication(options),
    useRemove: (_partyId, options) => useDeleteLegalEntityCommunication(options),
  },
  contacts: {
    permissions: LE_ENTITY_DETAILS.contacts,
    slug: () => 'commerce-le-entity-details-contacts',
    queryKey: () => LE_ENTITY_DETAILS_CONTACTS_TABLE_KEY,
    emptyDescription: 'Link a person to your legal entity as a contact to record who to reach and how.',
    useList: () => useLegalEntityContactsTable(),
    useCreate: (_partyId, options) => useAddLegalEntityContact(options),
    useUpdate: (_partyId, options) => useUpdateLegalEntityContact(options),
    useRemove: (_partyId, options) => useRemoveLegalEntityContact(options),
  },
};
