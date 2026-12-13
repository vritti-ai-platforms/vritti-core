// Legal entity profile (the legal entity's own business-partner record) permission codes — MUST match the cloud
// catalog's authored codes exactly. Every tab of the profile, tax registrations and bank accounts included, gates on
// these.
export const LE_PROFILE = {
  featureCode: 'profile',
  view: 'le.profile.view',
  edit: 'le.profile.edit',
  contacts: {
    view: 'le.profile.contacts.view',
    add: 'le.profile.contacts.add',
    edit: 'le.profile.contacts.edit',
    delete: 'le.profile.contacts.delete',
  },
  identifiers: {
    view: 'le.profile.identifiers.view',
    add: 'le.profile.identifiers.add',
    delete: 'le.profile.identifiers.delete',
  },
  addresses: {
    view: 'le.profile.addresses.view',
    add: 'le.profile.addresses.add',
    edit: 'le.profile.addresses.edit',
    delete: 'le.profile.addresses.delete',
  },
  licenses: {
    view: 'le.profile.licenses.view',
    add: 'le.profile.licenses.add',
    edit: 'le.profile.licenses.edit',
    delete: 'le.profile.licenses.delete',
  },
  communications: {
    view: 'le.profile.communications.view',
    add: 'le.profile.communications.add',
    edit: 'le.profile.communications.edit',
    delete: 'le.profile.communications.delete',
  },
  taxRegistrations: {
    view: 'le.profile.tax-registrations.view',
    add: 'le.profile.tax-registrations.add',
    edit: 'le.profile.tax-registrations.edit',
    delete: 'le.profile.tax-registrations.delete',
  },
  bankAccounts: {
    view: 'le.profile.bank-accounts.view',
    add: 'le.profile.bank-accounts.add',
    edit: 'le.profile.bank-accounts.edit',
    delete: 'le.profile.bank-accounts.delete',
  },
  socialProfiles: {
    view: 'le.profile.social-profiles.view',
    add: 'le.profile.social-profiles.add',
    edit: 'le.profile.social-profiles.edit',
    delete: 'le.profile.social-profiles.delete',
  },
} as const;
