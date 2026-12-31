// Import rules permission codes — MUST match the cloud catalog's authored codes exactly.
export const ORG_IMPORT_RULES = {
  featureCode: 'import-rules',
  view: 'org.import-rules.view',
  // The duties, import taxes and fees each country charges
  charges: {
    add: 'org.import-rules.charges.add',
    edit: 'org.import-rules.charges.edit',
    delete: 'org.import-rules.charges.delete',
  },
  // What each charge comes to for which goods
  tariffs: {
    view: 'org.import-rules.tariffs.view',
    add: 'org.import-rules.tariffs.add',
    edit: 'org.import-rules.tariffs.edit',
    delete: 'org.import-rules.tariffs.delete',
  },
  // What each country counts in the value it charges on
  customsValue: {
    view: 'org.import-rules.customs-value.view',
    add: 'org.import-rules.customs-value.add',
    edit: 'org.import-rules.customs-value.edit',
    delete: 'org.import-rules.customs-value.delete',
  },
  activity: {
    view: 'org.import-rules.activity.view',
  },
} as const;
