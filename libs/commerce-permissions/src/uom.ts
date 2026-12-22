export const ORG_UOM = {
  featureCode: 'uom',
  view: 'org.uom.view',
  add: 'org.uom.add',
  edit: 'org.uom.edit',
  delete: 'org.uom.delete',
  dim: {
    view: 'org.uom.dim.view',
    add: 'org.uom.dim.add',
    edit: 'org.uom.dim.edit',
    delete: 'org.uom.dim.delete',
  },
  // What was done to the units and dimensions and by whom
  activity: {
    view: 'org.uom.activity.view',
  },
} as const;
