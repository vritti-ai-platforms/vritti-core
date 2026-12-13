import { LE_PROFILE } from '@vritti/commerce-permissions/profile';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { Tabs } from '@vritti/quantum-ui/Tabs';
import { AddressesTab } from '@/components/party/tabs/addresses/AddressesTab';
import { BankAccountsTab } from '@/components/party/tabs/bank-accounts/BankAccountsTab';
import { CommunicationsTab } from '@/components/party/tabs/communications/CommunicationsTab';
import { ContactsTab } from '@/components/party/tabs/contacts/ContactsTab';
import { IdentifiersTab } from '@/components/party/tabs/identifiers/IdentifiersTab';
import { LicensesTab } from '@/components/party/tabs/licenses/LicensesTab';
import { RegistrationsTab } from '@/components/party/tabs/registrations/RegistrationsTab';
import { useLegalEntityProfile, useLegalEntityProfileCounts } from '@/hooks/legal-entity/profile';
import { legalEntityBindings } from './party-bindings';
import { OverviewTab } from './tabs/OverviewTab';

export const LegalEntityProfilePage = () => {
  const { data: profile } = useLegalEntityProfile();
  const { data: counts, isLoading: countsLoading } = useLegalEntityProfileCounts();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={profile.name} description={profile.code} />

      <Tabs
        tabs={[
          {
            value: 'overview',
            label: 'Overview',
            permission: LE_PROFILE.view,
            content: <OverviewTab profile={profile} />,
          },
          {
            value: 'addresses',
            label: 'Addresses',
            count: counts?.addressCount,
            countLoading: countsLoading,
            permission: LE_PROFILE.addresses.view,
            content: <AddressesTab partyId={profile.id} binding={legalEntityBindings.addresses} />,
          },
          {
            value: 'communications',
            label: 'Communications',
            count: counts?.communicationCount,
            countLoading: countsLoading,
            permission: LE_PROFILE.communications.view,
            content: <CommunicationsTab partyId={profile.id} binding={legalEntityBindings.communications} />,
          },
          {
            value: 'contacts',
            label: 'Contacts',
            count: counts?.contactCount,
            countLoading: countsLoading,
            permission: LE_PROFILE.contacts.view,
            content: <ContactsTab partyId={profile.id} binding={legalEntityBindings.contacts} />,
          },
          {
            value: 'identifiers',
            label: 'Identifiers',
            count: counts?.identifierCount,
            countLoading: countsLoading,
            permission: LE_PROFILE.identifiers.view,
            content: <IdentifiersTab partyId={profile.id} binding={legalEntityBindings.identifiers} />,
          },
          {
            value: 'licenses',
            label: 'Licenses',
            count: counts?.licenseCount,
            countLoading: countsLoading,
            permission: LE_PROFILE.licenses.view,
            content: <LicensesTab partyId={profile.id} binding={legalEntityBindings.licenses} />,
          },
          {
            value: 'registrations',
            label: 'Tax Registrations',
            count: counts?.registrationCount,
            countLoading: countsLoading,
            permission: LE_PROFILE.taxRegistrations.view,
            content: <RegistrationsTab partyId={profile.id} binding={legalEntityBindings.registrations} />,
          },
          {
            value: 'bank-accounts',
            label: 'Bank Accounts',
            count: counts?.bankAccountCount,
            countLoading: countsLoading,
            permission: LE_PROFILE.bankAccounts.view,
            content: <BankAccountsTab partyId={profile.id} binding={legalEntityBindings.bankAccounts} />,
          },
        ]}
      />
    </div>
  );
};
