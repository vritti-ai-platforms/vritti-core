export const ImportConsignmentStatusValues = {
  PLANNED: 'PLANNED',
  IN_TRANSIT: 'IN_TRANSIT',
  AT_CUSTOMS: 'AT_CUSTOMS',
  CLEARED: 'CLEARED',
} as const;
export type ImportConsignmentStatus =
  (typeof ImportConsignmentStatusValues)[keyof typeof ImportConsignmentStatusValues];

export const IMPORT_DELIVERY_TERMS = ['EXW', 'FCA', 'FAS', 'FOB', 'CFR', 'CIF', 'CPT', 'CIP', 'DAP', 'DPU'] as const;
export type ImportDeliveryTerms = (typeof IMPORT_DELIVERY_TERMS)[number];

export const CustomsDeclarationStatusValues = {
  DRAFT: 'DRAFT',
  POSTED: 'POSTED',
  SUPERSEDED: 'SUPERSEDED',
} as const;
export type CustomsDeclarationStatus =
  (typeof CustomsDeclarationStatusValues)[keyof typeof CustomsDeclarationStatusValues];

export const CustomsDutyPayerValues = { IMPORTER: 'IMPORTER', AGENT: 'AGENT' } as const;
export type CustomsDutyPayer = (typeof CustomsDutyPayerValues)[keyof typeof CustomsDutyPayerValues];
