// Legal entity Entity Details (the legal entity's own business-partner record) permission codes — MUST match the
// cloud catalog's authored codes exactly. Every tab of Entity Details, tax registrations and bank accounts included,
// gates on these.
export const LE_ENTITY_DETAILS = {
  featureCode: 'entity-details',
  view: 'le.entity-details.view',
  edit: 'le.entity-details.edit',
  contacts: {
    view: 'le.entity-details.contacts.view',
    add: 'le.entity-details.contacts.add',
    edit: 'le.entity-details.contacts.edit',
    delete: 'le.entity-details.contacts.delete',
  },
  identifiers: {
    view: 'le.entity-details.identifiers.view',
    add: 'le.entity-details.identifiers.add',
    delete: 'le.entity-details.identifiers.delete',
  },
  addresses: {
    view: 'le.entity-details.addresses.view',
    add: 'le.entity-details.addresses.add',
    edit: 'le.entity-details.addresses.edit',
    delete: 'le.entity-details.addresses.delete',
  },
  licenses: {
    view: 'le.entity-details.licenses.view',
    add: 'le.entity-details.licenses.add',
    edit: 'le.entity-details.licenses.edit',
    delete: 'le.entity-details.licenses.delete',
  },
  communications: {
    view: 'le.entity-details.communications.view',
    add: 'le.entity-details.communications.add',
    edit: 'le.entity-details.communications.edit',
    delete: 'le.entity-details.communications.delete',
  },
  taxRegistrations: {
    view: 'le.entity-details.tax-registrations.view',
    add: 'le.entity-details.tax-registrations.add',
    edit: 'le.entity-details.tax-registrations.edit',
    toggle: 'le.entity-details.tax-registrations.toggle',
    delete: 'le.entity-details.tax-registrations.delete',
  },
  bankAccounts: {
    view: 'le.entity-details.bank-accounts.view',
    add: 'le.entity-details.bank-accounts.add',
    edit: 'le.entity-details.bank-accounts.edit',
    toggle: 'le.entity-details.bank-accounts.toggle',
    delete: 'le.entity-details.bank-accounts.delete',
  },
  socialProfiles: {
    view: 'le.entity-details.social-profiles.view',
    add: 'le.entity-details.social-profiles.add',
    edit: 'le.entity-details.social-profiles.edit',
    delete: 'le.entity-details.social-profiles.delete',
  },
} as const;
