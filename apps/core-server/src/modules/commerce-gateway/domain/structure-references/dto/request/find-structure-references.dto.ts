// The workspaces core owns that commerce rows belong to
export const StructureOwnerValues = {
  SITE: 'SITE',
  LEGAL_ENTITY: 'LEGAL_ENTITY',
  PURCHASING_ORG: 'PURCHASING_ORG',
  SALES_ORG: 'SALES_ORG',
} as const;
export type StructureOwner = (typeof StructureOwnerValues)[keyof typeof StructureOwnerValues];

// A workspace that holds the rows being asked about
export interface StructureOwnerRefDto {
  owner: StructureOwner;
  ownerId: string;
}

export interface FindStructureReferencesDto extends StructureOwnerRefDto {
  // Counts only rows that also hold this workspace (a site's rows within one purchasing organization)
  within?: StructureOwnerRefDto;
}
