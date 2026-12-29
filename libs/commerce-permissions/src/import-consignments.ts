// The feature's catalog code; links resolve its path from the catalog by it
export const IMPORT_CONSIGNMENTS_FEATURE = 'import-consignments';

export const LE_IMPORT_CONSIGNMENTS = {
  featureCode: IMPORT_CONSIGNMENTS_FEATURE,
  view: 'le.import-consignments.view',
  add: 'le.import-consignments.add',
  edit: 'le.import-consignments.edit',
  delete: 'le.import-consignments.delete',
  // The freight, insurance and customs clearance of a consignment
  costs: {
    view: 'le.import-consignments.costs.view',
    add: 'le.import-consignments.costs.add',
    edit: 'le.import-consignments.costs.edit',
    delete: 'le.import-consignments.costs.delete',
  },
  // What customs assessed a consignment by
  declarations: {
    view: 'le.import-consignments.declarations.view',
    add: 'le.import-consignments.declarations.add',
    edit: 'le.import-consignments.declarations.edit',
    post: 'le.import-consignments.declarations.post',
    delete: 'le.import-consignments.declarations.delete',
  },
  activity: {
    view: 'le.import-consignments.activity.view',
  },
} as const;
