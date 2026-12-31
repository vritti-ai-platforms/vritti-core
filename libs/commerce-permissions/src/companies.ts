// Companies (organization Business Partners) permission codes — MUST match the cloud catalog's authored codes exactly.
export const ORG_COMPANIES = {
  featureCode: 'companies',
  view: 'org.companies.view',
  add: 'org.companies.add',
  edit: 'org.companies.edit',
  delete: 'org.companies.delete',
  contacts: {
    view: 'org.companies.contacts.view',
    add: 'org.companies.contacts.add',
    edit: 'org.companies.contacts.edit',
    delete: 'org.companies.contacts.delete',
  },
  taxRegistrations: {
    view: 'org.companies.tax-registrations.view',
    add: 'org.companies.tax-registrations.add',
    edit: 'org.companies.tax-registrations.edit',
    toggle: 'org.companies.tax-registrations.toggle',
    delete: 'org.companies.tax-registrations.delete',
  },
  identifiers: {
    view: 'org.companies.identifiers.view',
    add: 'org.companies.identifiers.add',
    delete: 'org.companies.identifiers.delete',
  },
  addresses: {
    view: 'org.companies.addresses.view',
    add: 'org.companies.addresses.add',
    edit: 'org.companies.addresses.edit',
    delete: 'org.companies.addresses.delete',
  },
  licenses: {
    view: 'org.companies.licenses.view',
    add: 'org.companies.licenses.add',
    edit: 'org.companies.licenses.edit',
    delete: 'org.companies.licenses.delete',
  },
  bankAccounts: {
    view: 'org.companies.bank-accounts.view',
    add: 'org.companies.bank-accounts.add',
    edit: 'org.companies.bank-accounts.edit',
    toggle: 'org.companies.bank-accounts.toggle',
    delete: 'org.companies.bank-accounts.delete',
  },
  communications: {
    view: 'org.companies.communications.view',
    add: 'org.companies.communications.add',
    edit: 'org.companies.communications.edit',
    delete: 'org.companies.communications.delete',
  },
  socialProfiles: {
    view: 'org.companies.social-profiles.view',
    add: 'org.companies.social-profiles.add',
    edit: 'org.companies.social-profiles.edit',
    delete: 'org.companies.social-profiles.delete',
  },
} as const;
