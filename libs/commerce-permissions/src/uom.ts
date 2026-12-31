export const ORG_UOM = {
  featureCode: 'uom',
  view: 'org.uom.view',
  // Adds a unit, of the standard list or the organization's own; delete removes either
  add: 'org.uom.add',
  edit: 'org.uom.edit',
  delete: 'org.uom.delete',
  measures: {
    view: 'org.uom.measures.view',
    add: 'org.uom.measures.add',
    edit: 'org.uom.measures.edit',
    delete: 'org.uom.measures.delete',
  },
  // What was done to the units and measures and by whom
  activity: {
    view: 'org.uom.activity.view',
  },
} as const;
