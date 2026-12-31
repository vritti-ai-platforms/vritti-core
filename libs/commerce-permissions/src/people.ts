// People (person business partners) permission codes — MUST match the cloud catalog's authored codes exactly.
export const ORG_PEOPLE = {
  featureCode: 'people',
  view: 'org.people.view',
  add: 'org.people.add',
  edit: 'org.people.edit',
  delete: 'org.people.delete',
  companies: {
    view: 'org.people.companies.view',
  },
  identifiers: {
    view: 'org.people.identifiers.view',
    add: 'org.people.identifiers.add',
    delete: 'org.people.identifiers.delete',
  },
  addresses: {
    view: 'org.people.addresses.view',
    add: 'org.people.addresses.add',
    edit: 'org.people.addresses.edit',
    delete: 'org.people.addresses.delete',
  },
  taxRegistrations: {
    view: 'org.people.tax-registrations.view',
    add: 'org.people.tax-registrations.add',
    edit: 'org.people.tax-registrations.edit',
    toggle: 'org.people.tax-registrations.toggle',
    delete: 'org.people.tax-registrations.delete',
  },
  licenses: {
    view: 'org.people.licenses.view',
    add: 'org.people.licenses.add',
    edit: 'org.people.licenses.edit',
    delete: 'org.people.licenses.delete',
  },
  bankAccounts: {
    view: 'org.people.bank-accounts.view',
    add: 'org.people.bank-accounts.add',
    edit: 'org.people.bank-accounts.edit',
    toggle: 'org.people.bank-accounts.toggle',
    delete: 'org.people.bank-accounts.delete',
  },
  communications: {
    view: 'org.people.communications.view',
    add: 'org.people.communications.add',
    edit: 'org.people.communications.edit',
    delete: 'org.people.communications.delete',
  },
  socialProfiles: {
    view: 'org.people.social-profiles.view',
    add: 'org.people.social-profiles.add',
    edit: 'org.people.social-profiles.edit',
    delete: 'org.people.social-profiles.delete',
  },
  wishlist: {
    view: 'org.people.wishlist.view',
  },
} as const;
