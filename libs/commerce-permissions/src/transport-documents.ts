// The feature's catalog code, the same in every scope it serves; links resolve its path from the catalog by it
export const TRANSPORT_DOCUMENTS_FEATURE = 'transport-documents';

// The transport document rules: which document goods sent from a country, or one of its regions, travel with above a
// value
export const ORG_TRANSPORT_DOCUMENTS = {
  featureCode: TRANSPORT_DOCUMENTS_FEATURE,
  view: 'org.transport-documents.view',
  add: 'org.transport-documents.add',
  edit: 'org.transport-documents.edit',
  delete: 'org.transport-documents.delete',
} as const;
