// Import rules permission codes — MUST match the cloud catalog's authored codes exactly.
export const ORG_IMPORT_RULES = {
  featureCode: 'import-rules',
  view: 'org.import-rules.view',
  add: 'org.import-rules.add',
  edit: 'org.import-rules.edit',
  delete: 'org.import-rules.delete',
  // What each charge comes to for which goods
  tariffs: {
    view: 'org.import-rules.tariffs.view',
    add: 'org.import-rules.tariffs.add',
    edit: 'org.import-rules.tariffs.edit',
    delete: 'org.import-rules.tariffs.delete',
  },
  // What each country counts in the value it charges on
  valueRules: {
    view: 'org.import-rules.value-rules.view',
    add: 'org.import-rules.value-rules.add',
    edit: 'org.import-rules.value-rules.edit',
    delete: 'org.import-rules.value-rules.delete',
  },
  activity: {
    view: 'org.import-rules.activity.view',
  },
} as const;
