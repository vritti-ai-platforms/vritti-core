// Exchange rates permission codes — MUST match the cloud catalog's authored codes exactly.
export const ORG_EXCHANGE_RATES = {
  featureCode: 'exchange-rates',
  view: 'org.exchange-rates.view',
  add: 'org.exchange-rates.add',
  edit: 'org.exchange-rates.edit',
  delete: 'org.exchange-rates.delete',
  // The kinds of rate the organization keeps (standard, bank selling, bank buying) and how each is read
  types: {
    view: 'org.exchange-rates.types.view',
    add: 'org.exchange-rates.types.add',
    edit: 'org.exchange-rates.types.edit',
    delete: 'org.exchange-rates.types.delete',
  },
  // Which rate type purchasing, sales and invoices convert at
  documents: {
    view: 'org.exchange-rates.documents.view',
    edit: 'org.exchange-rates.documents.edit',
  },
} as const;
