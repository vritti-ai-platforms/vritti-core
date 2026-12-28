export const UOM_SIZE_KINDS = ['FIXED', 'PIECES_BY_BATCH', 'CONTENT_BY_BATCH'] as const;
export type UomSizeKind = (typeof UOM_SIZE_KINDS)[number];
