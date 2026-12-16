import { LE_ENTITY_DETAILS } from '@vritti/commerce-permissions/entity-details';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { Tabs } from '@vritti/quantum-ui/Tabs';
import { AddressesTab } from '@/components/party/tabs/addresses/AddressesTab';
import { BankAccountsTab } from '@/components/party/tabs/bank-accounts/BankAccountsTab';
import { CommunicationsTab } from '@/components/party/tabs/communications/CommunicationsTab';
import { ContactsTab } from '@/components/party/tabs/contacts/ContactsTab';
import { IdentifiersTab } from '@/components/party/tabs/identifiers/IdentifiersTab';
import { LicensesTab } from '@/components/party/tabs/licenses/LicensesTab';
import { RegistrationsTab } from '@/components/party/tabs/registrations/RegistrationsTab';
import { useEntityDetails, useEntityDetailsCounts } from '@/hooks/legal-entity/entity-details';
import { legalEntityBindings } from './party-bindings';
import { OverviewTab } from './tabs/OverviewTab';

export const EntityDetailsPage = () => {
  const { data: details } = useEntityDetails();
  const { data: counts, isLoading: countsLoading } = useEntityDetailsCounts();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={details.name} description={details.code} />

      <Tabs
        tabs={[
          {
            value: 'overview',
            label: 'Overview',
            permission: LE_ENTITY_DETAILS.view,
            content: <OverviewTab details={details} />,
          },
          {
            value: 'addresses',
            label: 'Addresses',
            count: counts?.addressCount,
            countLoading: countsLoading,
            permission: LE_ENTITY_DETAILS.addresses.view,
            content: <AddressesTab partyId={details.id} binding={legalEntityBindings.addresses} />,
          },
          {
            value: 'communications',
            label: 'Communications',
            count: counts?.communicationCount,
            countLoading: countsLoading,
            permission: LE_ENTITY_DETAILS.communications.view,
            content: <CommunicationsTab partyId={details.id} binding={legalEntityBindings.communications} />,
          },
          {
            value: 'contacts',
            label: 'Contacts',
            count: counts?.contactCount,
            countLoading: countsLoading,
            permission: LE_ENTITY_DETAILS.contacts.view,
            content: <ContactsTab partyId={details.id} binding={legalEntityBindings.contacts} />,
          },
          {
            value: 'identifiers',
            label: 'Identifiers',
            count: counts?.identifierCount,
            countLoading: countsLoading,
            permission: LE_ENTITY_DETAILS.identifiers.view,
            content: (
              <IdentifiersTab
                partyId={details.id}
                countryCode={details.countryCode}
                binding={legalEntityBindings.identifiers}
              />
            ),
          },
          {
            value: 'licenses',
            label: 'Licenses',
            count: counts?.licenseCount,
            countLoading: countsLoading,
            permission: LE_ENTITY_DETAILS.licenses.view,
            content: <LicensesTab partyId={details.id} binding={legalEntityBindings.licenses} />,
          },
          {
            value: 'registrations',
            label: 'Tax Registrations',
            count: counts?.registrationCount,
            countLoading: countsLoading,
            permission: LE_ENTITY_DETAILS.taxRegistrations.view,
            content: <RegistrationsTab partyId={details.id} binding={legalEntityBindings.registrations} />,
          },
          {
            value: 'bank-accounts',
            label: 'Bank Accounts',
            count: counts?.bankAccountCount,
            countLoading: countsLoading,
            permission: LE_ENTITY_DETAILS.bankAccounts.view,
            content: <BankAccountsTab partyId={details.id} binding={legalEntityBindings.bankAccounts} />,
          },
        ]}
      />
    </div>
  );
};
