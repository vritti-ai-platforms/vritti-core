// The workspaces core owns that commerce rows belong to
export const StructureOwnerValues = {
  SITE: 'SITE',
  LEGAL_ENTITY: 'LEGAL_ENTITY',
  PURCHASING_ORG: 'PURCHASING_ORG',
} as const;
export type StructureOwner = (typeof StructureOwnerValues)[keyof typeof StructureOwnerValues];

export interface FindStructureReferencesDto {
  owner: StructureOwner;
  ownerId: string;
}
