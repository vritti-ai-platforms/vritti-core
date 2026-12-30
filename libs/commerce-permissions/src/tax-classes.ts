// Tax classes permission codes — MUST match the cloud catalog's authored codes exactly.
export const ORG_TAX_CLASSES = {
  featureCode: 'tax-classes',
  view: 'org.tax-classes.view',
  add: 'org.tax-classes.add',
  edit: 'org.tax-classes.edit',
  delete: 'org.tax-classes.delete',
  toggle: 'org.tax-classes.toggle',
  groups: {
    view: 'org.tax-classes.groups.view',
    add: 'org.tax-classes.groups.add',
    edit: 'org.tax-classes.groups.edit',
    delete: 'org.tax-classes.groups.delete',
  },
  // What was done to the tax classes and their group mappings and by whom
  activity: {
    view: 'org.tax-classes.activity.view',
  },
} as const;
