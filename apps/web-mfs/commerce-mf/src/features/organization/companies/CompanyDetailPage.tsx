import { ORG_COMPANIES } from '@vritti/commerce-permissions/companies';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import { DangerZone } from '@vritti/quantum-ui/DangerZone';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog, useSlugParams } from '@vritti/quantum-ui/hooks';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { Tabs } from '@vritti/quantum-ui/Tabs';
import { Building2, Pencil } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { AddressesTab } from '@/components/party/tabs/addresses/AddressesTab';
import { BankAccountsTab } from '@/components/party/tabs/bank-accounts/BankAccountsTab';
import { CommunicationsTab } from '@/components/party/tabs/communications/CommunicationsTab';
import { ContactsTab } from '@/components/party/tabs/contacts/ContactsTab';
import { IdentifiersTab } from '@/components/party/tabs/identifiers/IdentifiersTab';
import { LicensesTab } from '@/components/party/tabs/licenses/LicensesTab';
import { RegistrationsTab } from '@/components/party/tabs/registrations/RegistrationsTab';
import { SocialProfilesTab } from '@/components/party/tabs/social-profiles/SocialProfilesTab';
import { useCompanyById, useCompanyCounts, useDeleteCompany } from '@/hooks/organization/companies';
import { EditCompanyDialog } from './forms/EditCompanyDialog';
import { companyBindings } from './party-bindings';
import { OverviewTab } from './tabs/OverviewTab';

export const CompanyDetailPage = () => {
  const { id } = useSlugParams('companySlug');
  const navigate = useNavigate();
  const { data: company } = useCompanyById(id);
  const { data: counts, isLoading: countsLoading } = useCompanyCounts(id);
  const editDialog = useDialog();
  const deleteMutation = useDeleteCompany();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={company.displayName}
        description={company.legalName ?? undefined}
        titleSlot={company.isLegalEntity && <Badge variant="secondary">Legal entity</Badge>}
        actions={
          <Button
            variant="outline"
            size="sm"
            permission={ORG_COMPANIES.edit}
            startAdornment={<Pencil className="size-3.5" />}
            onClick={editDialog.open}
          >
            Edit
          </Button>
        }
      />

      <Tabs
        tabs={[
          {
            value: 'overview',
            label: 'Overview',
            permission: ORG_COMPANIES.view,
            content: <OverviewTab company={company} />,
          },
          {
            value: 'addresses',
            label: 'Addresses',
            count: counts?.addressCount,
            countLoading: countsLoading,
            permission: ORG_COMPANIES.addresses.view,
            content: <AddressesTab partyId={company.id} binding={companyBindings.addresses} />,
          },
          {
            value: 'communications',
            label: 'Communications',
            count: counts?.communicationCount,
            countLoading: countsLoading,
            permission: ORG_COMPANIES.communications.view,
            content: <CommunicationsTab partyId={company.id} binding={companyBindings.communications} />,
          },
          {
            value: 'social-profiles',
            label: 'Social Profiles',
            count: counts?.socialProfileCount,
            countLoading: countsLoading,
            permission: ORG_COMPANIES.socialProfiles.view,
            content: <SocialProfilesTab partyId={company.id} binding={companyBindings.socialProfiles} />,
          },
          {
            value: 'contacts',
            label: 'Contacts',
            count: counts?.contactCount,
            countLoading: countsLoading,
            permission: ORG_COMPANIES.contacts.view,
            content: <ContactsTab partyId={company.id} binding={companyBindings.contacts} />,
          },
          {
            value: 'registrations',
            label: 'Tax Registrations',
            count: counts?.registrationCount,
            countLoading: countsLoading,
            permission: ORG_COMPANIES.taxRegistrations.view,
            content: <RegistrationsTab partyId={company.id} binding={companyBindings.registrations} />,
          },
          {
            value: 'licenses',
            label: 'Licenses',
            count: counts?.licenseCount,
            countLoading: countsLoading,
            permission: ORG_COMPANIES.licenses.view,
            content: <LicensesTab partyId={company.id} binding={companyBindings.licenses} />,
          },
          {
            value: 'bank-accounts',
            label: 'Bank Accounts',
            count: counts?.bankAccountCount,
            countLoading: countsLoading,
            permission: ORG_COMPANIES.bankAccounts.view,
            content: <BankAccountsTab partyId={company.id} binding={companyBindings.bankAccounts} />,
          },
          {
            value: 'identifiers',
            label: 'Identifiers',
            count: counts?.identifierCount,
            countLoading: countsLoading,
            permission: ORG_COMPANIES.identifiers.view,
            content: (
              <IdentifiersTab
                partyId={company.id}
                countryCode={company.countryCode}
                binding={companyBindings.identifiers}
              />
            ),
          },
        ]}
      />

      <DangerZone
        title="Delete this company"
        description="This action cannot be undone. The company and its contacts and tax registrations will be permanently removed."
        buttonText="Delete Company"
        permission={ORG_COMPANIES.delete}
        confirm={{
          title: `Delete "${company.displayName}"?`,
          description: 'This company and its contacts and tax registrations will be permanently removed.',
          confirmLabel: 'Delete',
          variant: 'destructive',
        }}
        onClick={() => deleteMutation.mutateAsync(company.id, { onSuccess: () => navigate('..') })}
        disabled={company.isLegalEntity || !company.canDelete || deleteMutation.isPending}
        isLoading={deleteMutation.isPending}
        warning={
          company.isLegalEntity
            ? "This is your legal entity — it can't be deleted or deactivated."
            : 'This company is linked to a supplier and cannot be deleted. Remove the supplier record first.'
        }
        showWarning={company.isLegalEntity || !company.canDelete}
      />

      <Dialog
        handle={editDialog}
        icon={Building2}
        title="Edit Company"
        description="Update the details for this company."
        className="max-w-3xl"
        content={(close) => <EditCompanyDialog company={company} onSuccess={close} onCancel={close} />}
      />
    </div>
  );
};
